import os

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.dbt_runner import DbtRunnerService
from ..services.manifest import ManifestService
from ..services.project_fs import ProjectFileService

bp = Blueprint("snapshots", __name__, url_prefix="/api/projects/<int:project_id>/snapshots")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_snapshots(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    nodes = ManifestService.get_nodes(project.path, resource_type="snapshot")
    if not nodes:
        snapshots_dir = os.path.join(project.path, "snapshots")
        if os.path.isdir(snapshots_dir):
            snapshots = []
            for f in os.listdir(snapshots_dir):
                if f.endswith(".sql"):
                    snapshots.append({
                        "name": os.path.splitext(f)[0],
                        "path": os.path.join("snapshots", f),
                        "resource_type": "snapshot",
                    })
            return jsonify(snapshots)
    return jsonify(nodes)


@bp.route("/", methods=["POST"])
def create_snapshot(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Snapshot name is required"}), 400

    config = {
        "strategy": data.get("strategy", "timestamp"),
        "unique_key": data.get("unique_key", "id"),
        "source_model": data.get("source_model", "ref('source_model')"),
        "updated_at": data.get("updated_at", "updated_at"),
    }
    path = ProjectFileService.create_snapshot(project.path, data["name"], config)
    return jsonify({"name": data["name"], "path": path}), 201


@bp.route("/<snapshot_id>", methods=["GET"])
def get_snapshot(project_id, snapshot_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, snapshot_id)
    if node:
        file_path = node.get("original_file_path", "")
        sql = ""
        if file_path:
            try:
                sql = ProjectFileService.read_file(project.path, file_path)
            except FileNotFoundError:
                pass
        return jsonify({**node, "sql": sql})

    snapshot_path = os.path.join("snapshots", f"{snapshot_id}.sql")
    try:
        sql = ProjectFileService.read_file(project.path, snapshot_path)
        return jsonify({"name": snapshot_id, "sql": sql, "path": snapshot_path})
    except FileNotFoundError:
        return jsonify({"error": "Snapshot not found"}), 404


@bp.route("/<snapshot_id>", methods=["PUT"])
def update_snapshot(project_id, snapshot_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or "sql" not in data:
        return jsonify({"error": "SQL is required"}), 400

    node = ManifestService.get_node(project.path, snapshot_id)
    if node:
        file_path = node.get("original_file_path", "")
    else:
        file_path = os.path.join("snapshots", f"{snapshot_id}.sql")

    try:
        ProjectFileService.write_file(project.path, file_path, data["sql"])
        return jsonify({"message": "Snapshot updated"})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except OSError:
        return jsonify({"error": "Failed to update snapshot"}), 500


@bp.route("/<snapshot_id>", methods=["DELETE"])
def delete_snapshot(project_id, snapshot_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, snapshot_id)
    if node:
        file_path = node.get("original_file_path", "")
    else:
        file_path = os.path.join("snapshots", f"{snapshot_id}.sql")

    try:
        ProjectFileService.delete_file(project.path, file_path)
        return jsonify({"message": "Snapshot deleted"})
    except FileNotFoundError:
        return jsonify({"error": "Snapshot not found"}), 404


@bp.route("/run", methods=["POST"])
def run_snapshots(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json() or {}
    selector = data.get("selector", "")
    run = DbtRunnerService.run_async(project_id, "snapshot", selector=selector)
    return jsonify(run.to_dict()), 202
