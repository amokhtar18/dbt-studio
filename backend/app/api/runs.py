import json
import os

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..models.run import Run
from ..services.dbt_runner import DbtRunnerService

bp = Blueprint("runs", __name__, url_prefix="/api/projects/<int:project_id>/runs")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_runs(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    status = request.args.get("status")
    command = request.args.get("command")

    query = Run.query.filter_by(project_id=project_id)
    if status:
        query = query.filter_by(status=status)
    if command:
        query = query.filter(Run.command.ilike(f"%{command}%"))

    query = query.order_by(Run.id.desc())
    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return jsonify({
        "runs": [r.to_dict() for r in pagination.items],
        "total": pagination.total,
        "page": page,
        "per_page": per_page,
        "pages": pagination.pages,
    })


@bp.route("/", methods=["POST"])
def start_run(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("command"):
        return jsonify({"error": "Command is required"}), 400

    command = data["command"]
    selector = data.get("selector", "")
    flags = data.get("flags", {})
    args = data.get("args", [])

    run = DbtRunnerService.run_async(
        project_id, command, args=args if args else None,
        selector=selector, flags=flags
    )
    return jsonify(run.to_dict()), 202


@bp.route("/<int:run_id>", methods=["GET"])
def get_run(project_id, run_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    run = db.session.get(Run, run_id)
    if not run or run.project_id != project_id:
        return jsonify({"error": "Run not found"}), 404
    return jsonify(run.to_dict())


@bp.route("/<int:run_id>/cancel", methods=["POST"])
def cancel_run(project_id, run_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    success = DbtRunnerService.cancel_run(run_id)
    if success:
        return jsonify({"message": "Run cancelled"})
    return jsonify({"error": "Run could not be cancelled"}), 400


@bp.route("/retry", methods=["POST"])
def retry_run(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    last_failed = (
        Run.query.filter_by(project_id=project_id, status="error")
        .order_by(Run.id.desc())
        .first()
    )
    if not last_failed:
        return jsonify({"error": "No failed run to retry"}), 404

    flags = json.loads(last_failed.flags_json) if last_failed.flags_json else {}
    run = DbtRunnerService.run_async(
        project_id,
        last_failed.command,
        selector=last_failed.selector,
        flags=flags,
    )
    return jsonify(run.to_dict()), 202


@bp.route("/<int:run_id>/logs", methods=["GET"])
def get_run_logs(project_id, run_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    run = db.session.get(Run, run_id)
    if not run or run.project_id != project_id:
        return jsonify({"error": "Run not found"}), 404
    return jsonify({"run_id": run_id, "log": run.log_text})


@bp.route("/<int:run_id>/results", methods=["GET"])
def get_run_results(project_id, run_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    run = db.session.get(Run, run_id)
    if not run or run.project_id != project_id:
        return jsonify({"error": "Run not found"}), 404

    results = {}
    if run.results_json:
        try:
            results = json.loads(run.results_json)
        except json.JSONDecodeError:
            pass
    return jsonify({"run_id": run_id, "results": results})


@bp.route("/artifacts", methods=["GET"])
def list_artifacts(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    target_dir = os.path.join(project.path, "target")
    if not os.path.isdir(target_dir):
        return jsonify([])

    artifacts = []
    for f in os.listdir(target_dir):
        if f.endswith(".json"):
            full_path = os.path.join(target_dir, f)
            artifacts.append({
                "name": f,
                "size": os.path.getsize(full_path),
                "modified": os.path.getmtime(full_path),
            })
    return jsonify(artifacts)


@bp.route("/artifacts/<artifact_name>", methods=["GET"])
def get_artifact(project_id, artifact_name):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    if "/" in artifact_name or ".." in artifact_name:
        return jsonify({"error": "Invalid artifact name"}), 400

    artifact_path = os.path.join(project.path, "target", artifact_name)
    if not os.path.isfile(artifact_path):
        return jsonify({"error": "Artifact not found"}), 404

    try:
        with open(artifact_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return jsonify(data)
    except (json.JSONDecodeError, OSError) as e:
        return jsonify({"error": f"Failed to read artifact: {str(e)}"}), 500
