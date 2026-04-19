import json
import os
import signal
import subprocess
import threading
from datetime import datetime, timezone

from ..extensions import db, socketio
from ..models.run import Run


class DbtRunnerService:
    _active_processes = {}
    _lock = threading.Lock()

    AVAILABLE_COMMANDS = [
        {"name": "init", "description": "Initialize a new dbt project"},
        {"name": "deps", "description": "Install dbt packages from packages.yml"},
        {"name": "clean", "description": "Delete target/ and other artifacts"},
        {"name": "debug", "description": "Test database connection and show debug info"},
        {"name": "parse", "description": "Parse the project and validate structure"},
        {"name": "compile", "description": "Compile SQL models without running them"},
        {"name": "run", "description": "Run dbt models"},
        {"name": "build", "description": "Run models, tests, seeds, and snapshots"},
        {"name": "test", "description": "Run dbt tests"},
        {"name": "seed", "description": "Load seed CSV files into warehouse"},
        {"name": "snapshot", "description": "Run snapshot models"},
        {"name": "run-operation", "description": "Run a macro as an operation"},
        {"name": "docs generate", "description": "Generate documentation artifacts"},
        {"name": "source freshness", "description": "Check source data freshness"},
        {"name": "list", "description": "List resources in the project"},
        {"name": "show", "description": "Preview compiled SQL and results"},
        {"name": "retry", "description": "Retry the last failed run"},
        {"name": "clone", "description": "Clone models from another environment"},
    ]

    @classmethod
    def run_command(cls, project_path, command, args=None, socketio_room=None):
        cmd_parts = ["dbt"] + command.split()
        if args:
            cmd_parts.extend(args)

        full_log = []
        exit_code = -1

        try:
            process = subprocess.Popen(
                cmd_parts,
                cwd=project_path,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                env={**os.environ, "DBT_PROFILES_DIR": project_path},
            )

            if socketio_room:
                with cls._lock:
                    cls._active_processes[socketio_room] = process

            for line in iter(process.stdout.readline, ""):
                stripped = line.rstrip("\n")
                full_log.append(stripped)
                if socketio_room:
                    socketio.emit(
                        "run_log",
                        {"line": stripped, "room": socketio_room},
                        room=socketio_room,
                    )

            process.wait()
            exit_code = process.returncode

        except FileNotFoundError:
            error_msg = "dbt command not found. Ensure dbt is installed and on PATH."
            full_log.append(error_msg)
            if socketio_room:
                socketio.emit("run_log", {"line": error_msg, "room": socketio_room}, room=socketio_room)
        except Exception as e:
            error_msg = f"Error executing dbt command: {str(e)}"
            full_log.append(error_msg)
            if socketio_room:
                socketio.emit("run_log", {"line": error_msg, "room": socketio_room}, room=socketio_room)
        finally:
            if socketio_room:
                with cls._lock:
                    cls._active_processes.pop(socketio_room, None)

        return {"exit_code": exit_code, "log": "\n".join(full_log)}

    @classmethod
    def run_async(cls, project_id, command, args=None, triggered_by="manual", selector="", flags=None):
        from flask import current_app

        app = current_app._get_current_object()

        run = Run(
            project_id=project_id,
            command=command,
            status="pending",
            triggered_by=triggered_by,
            selector=selector or "",
            flags_json=json.dumps(flags) if flags else "{}",
        )
        db.session.add(run)
        db.session.commit()
        run_id = run.id

        def execute_run():
            with app.app_context():
                run_record = db.session.get(Run, run_id)
                if not run_record:
                    return

                from ..models.project import Project

                project = db.session.get(Project, project_id)
                if not project:
                    run_record.status = "error"
                    run_record.log_text = "Project not found"
                    db.session.commit()
                    return

                run_record.set_running()
                db.session.commit()

                room = f"run_{run_id}"
                socketio.emit("run_status", {"run_id": run_id, "status": "running"}, room=room)

                cmd_args = list(args) if args else []
                if selector:
                    cmd_args.extend(["--select", selector])
                if flags:
                    for key, value in flags.items():
                        if value is True:
                            cmd_args.append(f"--{key}")
                        elif value is not False and value is not None:
                            cmd_args.extend([f"--{key}", str(value)])

                result = cls.run_command(project.path, command, cmd_args, room)

                run_record = db.session.get(Run, run_id)
                run_record.log_text = result["log"]

                success = result["exit_code"] == 0
                run_record.set_complete(success=success)

                results_path = os.path.join(project.path, "target", "run_results.json")
                if os.path.exists(results_path):
                    try:
                        with open(results_path, "r") as f:
                            run_record.results_json = f.read()
                    except OSError:
                        pass

                db.session.commit()
                socketio.emit(
                    "run_complete",
                    {"run_id": run_id, "status": run_record.status, "exit_code": result["exit_code"]},
                    room=room,
                )

        thread = threading.Thread(target=execute_run, daemon=True)
        thread.start()
        return run

    @classmethod
    def cancel_run(cls, run_id):
        room = f"run_{run_id}"
        with cls._lock:
            process = cls._active_processes.get(room)
            if process and process.poll() is None:
                try:
                    os.kill(process.pid, signal.SIGTERM)
                except OSError:
                    pass

        run = db.session.get(Run, run_id)
        if run and run.status == "running":
            run.set_cancelled()
            db.session.commit()
            socketio.emit("run_status", {"run_id": run_id, "status": "cancelled"}, room=room)
            return True
        return False

    @classmethod
    def get_available_commands(cls):
        return cls.AVAILABLE_COMMANDS
