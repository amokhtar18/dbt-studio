import os
import subprocess

from flask import Blueprint, current_app, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.dbt_runner import DbtRunnerService
from ..services.project_fs import ProjectFileService

bp = Blueprint("projects", __name__, url_prefix="/api/projects")


@bp.route("/", methods=["GET"])
def list_projects():
    projects = Project.query.all()
    return jsonify([p.to_dict() for p in projects])


@bp.route("/browse", methods=["GET"])
def browse_projects_dir():
    """List directories in the projects root for discovery / import."""
    projects_dir = current_app.config["DBT_PROJECTS_DIR"]
    if not os.path.isdir(projects_dir):
        return jsonify([])

    registered = {p.path for p in Project.query.all()}
    result = []
    for entry in sorted(os.listdir(projects_dir)):
        full = os.path.join(projects_dir, entry)
        if not os.path.isdir(full) or entry.startswith("."):
            continue
        has_dbt = os.path.isfile(os.path.join(full, "dbt_project.yml"))
        result.append({
            "name": entry,
            "path": full,
            "is_dbt_project": has_dbt,
            "registered": full in registered,
        })
    return jsonify(result)


@bp.route("/", methods=["POST"])
def create_project():
    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Project name is required"}), 400

    name = data["name"]
    projects_dir = current_app.config["DBT_PROJECTS_DIR"]

    if data.get("git_url"):
        project_path = os.path.join(projects_dir, name)
        try:
            subprocess.run(
                ["git", "clone", data["git_url"], project_path],
                check=True,
                capture_output=True,
                text=True,
            )
        except subprocess.CalledProcessError as e:
            return jsonify({"error": f"Git clone failed: {e.stderr}"}), 400
    elif data.get("path"):
        project_path = data["path"]
        if not os.path.isdir(project_path):
            return jsonify({"error": f"Path does not exist: {project_path}"}), 400
    else:
        project_path = os.path.join(projects_dir, name)
        os.makedirs(project_path, exist_ok=True)

    project = Project(
        name=name,
        path=project_path,
        description=data.get("description", ""),
        dbt_version=data.get("dbt_version", ""),
        default_target=data.get("default_target", "dev"),
        default_profile=data.get("default_profile", name),
    )
    db.session.add(project)
    db.session.commit()
    return jsonify(project.to_dict()), 201


@bp.route("/<int:project_id>", methods=["GET"])
def get_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404
    return jsonify(project.to_dict())


@bp.route("/<int:project_id>", methods=["PUT"])
def update_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if data.get("name"):
        project.name = data["name"]
    if data.get("description") is not None:
        project.description = data["description"]
    if data.get("default_target"):
        project.default_target = data["default_target"]
    if data.get("default_profile"):
        project.default_profile = data["default_profile"]

    db.session.commit()
    return jsonify(project.to_dict())


@bp.route("/<int:project_id>", methods=["DELETE"])
def delete_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    db.session.delete(project)
    db.session.commit()
    return jsonify({"message": "Project deleted"})


@bp.route("/<int:project_id>/init", methods=["POST"])
def init_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    result = DbtRunnerService.run_command(project.path, "init")
    return jsonify(result)


@bp.route("/<int:project_id>/config", methods=["GET"])
def get_config(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404
    try:
        config = ProjectFileService.get_project_config(project.path)
        return jsonify(config)
    except FileNotFoundError:
        return jsonify({"error": "dbt_project.yml not found"}), 404


@bp.route("/<int:project_id>/config", methods=["PUT"])
def update_config(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    try:
        config = ProjectFileService.update_project_config(project.path, data)
        return jsonify(config)
    except FileNotFoundError:
        return jsonify({"error": "dbt_project.yml not found"}), 404
    except OSError:
        return jsonify({"error": "Failed to update project config"}), 500


@bp.route("/<int:project_id>/profiles", methods=["GET"])
def get_profiles(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    profiles = ProjectFileService.get_profiles(project.path)
    return jsonify(profiles if profiles else {})


@bp.route("/<int:project_id>/profiles", methods=["PUT"])
def update_profiles(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    result = ProjectFileService.update_profiles(project.path, data)
    return jsonify(result)


@bp.route("/<int:project_id>/debug", methods=["POST"])
def debug_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    result = DbtRunnerService.run_command(project.path, "debug")
    return jsonify(result)


@bp.route("/<int:project_id>/packages", methods=["GET"])
def get_packages(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    packages = ProjectFileService.get_packages(project.path)
    return jsonify(packages if packages else {"packages": []})


@bp.route("/<int:project_id>/packages", methods=["PUT"])
def update_packages(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    result = ProjectFileService.update_packages(project.path, data)
    return jsonify(result)


@bp.route("/<int:project_id>/deps", methods=["POST"])
def install_deps(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    result = DbtRunnerService.run_command(project.path, "deps")
    return jsonify(result)


@bp.route("/<int:project_id>/clean", methods=["POST"])
def clean_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    result = DbtRunnerService.run_command(project.path, "clean")
    return jsonify(result)


@bp.route("/<int:project_id>/parse", methods=["POST"])
def parse_project(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    result = DbtRunnerService.run_command(project.path, "parse")
    return jsonify(result)


@bp.route("/<int:project_id>/files", methods=["GET"])
def list_files(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    subdir = request.args.get("subdir", "")
    try:
        files = ProjectFileService.list_files(project.path, subdir)
        return jsonify(files)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/<int:project_id>/files/<path:file_path>", methods=["GET"])
def read_file(project_id, file_path):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    try:
        content = ProjectFileService.read_file(project.path, file_path)
        return jsonify({"path": file_path, "content": content})
    except FileNotFoundError:
        return jsonify({"error": "File not found"}), 404
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/<int:project_id>/files/<path:file_path>", methods=["PUT"])
def write_file(project_id, file_path):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or "content" not in data:
        return jsonify({"error": "Content is required"}), 400

    try:
        ProjectFileService.write_file(project.path, file_path, data["content"])
        return jsonify({"path": file_path, "message": "File saved"})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/<int:project_id>/files/<path:file_path>", methods=["DELETE"])
def delete_file(project_id, file_path):
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    try:
        ProjectFileService.delete_file(project.path, file_path)
        return jsonify({"message": "File deleted"})
    except FileNotFoundError:
        return jsonify({"error": "File not found"}), 404
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
