import os

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.dbt_runner import DbtRunnerService
from ..services.manifest import ManifestService
from ..services.project_fs import ProjectFileService

bp = Blueprint("macros", __name__, url_prefix="/api/projects/<int:project_id>/macros")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_macros(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    macros = ManifestService.get_macros(project.path)
    if not macros:
        macros_dir = os.path.join(project.path, "macros")
        if os.path.isdir(macros_dir):
            result = []
            for root, _dirs, files in os.walk(macros_dir):
                for f in files:
                    if f.endswith(".sql"):
                        rel_path = os.path.relpath(os.path.join(root, f), project.path)
                        result.append({
                            "name": os.path.splitext(f)[0],
                            "path": rel_path,
                        })
            return jsonify(result)
    return jsonify(macros)


@bp.route("/", methods=["POST"])
def create_macro(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Macro name is required"}), 400

    sql = data.get("sql", "-- macro logic here")
    path = ProjectFileService.create_macro(project.path, data["name"], sql)
    return jsonify({"name": data["name"], "path": path}), 201


@bp.route("/<macro_id>", methods=["GET"])
def get_macro(project_id, macro_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, macro_id)
    if node:
        file_path = node.get("original_file_path", "")
        sql = ""
        if file_path:
            try:
                sql = ProjectFileService.read_file(project.path, file_path)
            except FileNotFoundError:
                pass
        return jsonify({**node, "sql": sql})

    macro_path = os.path.join("macros", f"{macro_id}.sql")
    try:
        sql = ProjectFileService.read_file(project.path, macro_path)
        return jsonify({"name": macro_id, "sql": sql, "path": macro_path})
    except FileNotFoundError:
        return jsonify({"error": "Macro not found"}), 404


@bp.route("/<macro_id>", methods=["PUT"])
def update_macro(project_id, macro_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or "sql" not in data:
        return jsonify({"error": "SQL is required"}), 400

    node = ManifestService.get_node(project.path, macro_id)
    if node:
        file_path = node.get("original_file_path", "")
    else:
        file_path = os.path.join("macros", f"{macro_id}.sql")

    try:
        ProjectFileService.write_file(project.path, file_path, data["sql"])
        return jsonify({"message": "Macro updated"})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except OSError:
        return jsonify({"error": "Failed to update macro"}), 500


@bp.route("/<macro_id>", methods=["DELETE"])
def delete_macro(project_id, macro_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, macro_id)
    if node:
        file_path = node.get("original_file_path", "")
    else:
        file_path = os.path.join("macros", f"{macro_id}.sql")

    try:
        ProjectFileService.delete_file(project.path, file_path)
        return jsonify({"message": "Macro deleted"})
    except FileNotFoundError:
        return jsonify({"error": "Macro not found"}), 404


@bp.route("/run-operation", methods=["POST"])
def run_operation(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("macro"):
        return jsonify({"error": "Macro name is required"}), 400

    args_list = ["--args", data.get("args", "{}")]
    run = DbtRunnerService.run_async(
        project_id, "run-operation", args=[data["macro"]] + args_list
    )
    return jsonify(run.to_dict()), 202
