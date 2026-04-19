import os

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.dbt_runner import DbtRunnerService
from ..services.project_fs import ProjectFileService

bp = Blueprint("seeds", __name__, url_prefix="/api/projects/<int:project_id>/seeds")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_seeds(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    seeds_dir = os.path.join(project.path, "seeds")
    if not os.path.isdir(seeds_dir):
        return jsonify([])

    seeds = []
    for root, _dirs, files in os.walk(seeds_dir):
        for f in files:
            if f.endswith(".csv"):
                rel_path = os.path.relpath(os.path.join(root, f), project.path)
                seeds.append({
                    "name": os.path.splitext(f)[0],
                    "path": rel_path,
                })
    return jsonify(seeds)


@bp.route("/", methods=["POST"])
def create_seed(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Seed name is required"}), 400

    csv_content = data.get("content", "id\n1")
    path = ProjectFileService.create_seed(project.path, data["name"], csv_content)
    return jsonify({"name": data["name"], "path": path}), 201


@bp.route("/<seed_name>", methods=["GET"])
def get_seed(project_id, seed_name):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    seed_path = os.path.join("seeds", f"{seed_name}.csv")
    try:
        content = ProjectFileService.read_file(project.path, seed_path)
        return jsonify({"name": seed_name, "path": seed_path, "content": content})
    except FileNotFoundError:
        return jsonify({"error": "Seed not found"}), 404


@bp.route("/<seed_name>", methods=["PUT"])
def update_seed(project_id, seed_name):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or "content" not in data:
        return jsonify({"error": "Content is required"}), 400

    seed_path = os.path.join("seeds", f"{seed_name}.csv")
    try:
        ProjectFileService.write_file(project.path, seed_path, data["content"])
        return jsonify({"message": "Seed updated", "name": seed_name})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except OSError:
        return jsonify({"error": "Failed to update seed"}), 500


@bp.route("/<seed_name>", methods=["DELETE"])
def delete_seed(project_id, seed_name):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    seed_path = os.path.join("seeds", f"{seed_name}.csv")
    try:
        ProjectFileService.delete_file(project.path, seed_path)
        return jsonify({"message": "Seed deleted"})
    except FileNotFoundError:
        return jsonify({"error": "Seed not found"}), 404


@bp.route("/run", methods=["POST"])
def run_seeds(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json() or {}
    selector = data.get("selector", "")
    run = DbtRunnerService.run_async(project_id, "seed", selector=selector)
    return jsonify(run.to_dict()), 202
