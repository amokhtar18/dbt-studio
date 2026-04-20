import os

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.dbt_runner import DbtRunnerService
from ..services.project_fs import ProjectFileService

bp = Blueprint("analyses", __name__, url_prefix="/api/projects/<int:project_id>/analyses")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_analyses(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    analyses_dir = os.path.join(project.path, "analyses")
    if not os.path.isdir(analyses_dir):
        return jsonify([])

    result = []
    for root, _dirs, files in os.walk(analyses_dir):
        for f in files:
            if f.endswith(".sql"):
                rel_path = os.path.relpath(os.path.join(root, f), project.path)
                result.append({
                    "name": os.path.splitext(f)[0],
                    "path": rel_path,
                    "resource_type": "analysis",
                })
    return jsonify(result)


@bp.route("/", methods=["POST"])
def create_analysis(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Analysis name is required"}), 400

    sql = data.get("sql", "-- analysis SQL here")
    path = ProjectFileService.create_analysis(project.path, data["name"], sql)
    return jsonify({"name": data["name"], "path": path}), 201


@bp.route("/<analysis_id>", methods=["GET"])
def get_analysis(project_id, analysis_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    analysis_path = os.path.join("analyses", f"{analysis_id}.sql")
    try:
        sql = ProjectFileService.read_file(project.path, analysis_path)
        return jsonify({"name": analysis_id, "sql": sql, "path": analysis_path})
    except FileNotFoundError:
        return jsonify({"error": "Analysis not found"}), 404


@bp.route("/<analysis_id>", methods=["PUT"])
def update_analysis(project_id, analysis_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or "sql" not in data:
        return jsonify({"error": "SQL is required"}), 400

    analysis_path = os.path.join("analyses", f"{analysis_id}.sql")
    try:
        ProjectFileService.write_file(project.path, analysis_path, data["sql"])
        return jsonify({"message": "Analysis updated"})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except OSError:
        return jsonify({"error": "Failed to update analysis"}), 500


@bp.route("/<analysis_id>", methods=["DELETE"])
def delete_analysis(project_id, analysis_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    analysis_path = os.path.join("analyses", f"{analysis_id}.sql")
    try:
        ProjectFileService.delete_file(project.path, analysis_path)
        return jsonify({"message": "Analysis deleted"})
    except FileNotFoundError:
        return jsonify({"error": "Analysis not found"}), 404


@bp.route("/<analysis_id>/compile", methods=["POST"])
def compile_analysis(project_id, analysis_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    result = DbtRunnerService.run_command(
        project.path, "compile", ["--select", analysis_id]
    )
    return jsonify(result)
