import os

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.manifest import ManifestService
from ..services.project_fs import ProjectFileService

bp = Blueprint("explorer", __name__, url_prefix="/api/projects/<int:project_id>/explorer")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/dag", methods=["GET"])
def get_dag(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    dag = ManifestService.get_dag(project.path)
    return jsonify(dag)


@bp.route("/lineage/<path:node_id>", methods=["GET"])
def get_lineage(project_id, node_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    direction = request.args.get("direction", "both")
    depth = int(request.args.get("depth", 3))

    lineage = ManifestService.get_lineage(project.path, node_id, direction, depth)
    return jsonify(lineage)


@bp.route("/search", methods=["GET"])
def search_nodes(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    query = request.args.get("q", "").lower()
    resource_type = request.args.get("type")
    tag = request.args.get("tag")

    if not query and not resource_type and not tag:
        return jsonify([])

    manifest = ManifestService.parse_manifest(project.path)
    if not manifest:
        return jsonify([])

    results = []
    all_nodes = {}
    all_nodes.update(manifest.get("nodes", {}))
    all_nodes.update(manifest.get("sources", {}))
    all_nodes.update(manifest.get("exposures", {}))
    all_nodes.update(manifest.get("metrics", {}))

    for uid, node in all_nodes.items():
        if resource_type and node.get("resource_type") != resource_type:
            continue
        if tag and tag not in node.get("tags", []):
            continue
        if query:
            name = (node.get("name") or "").lower()
            desc = (node.get("description") or "").lower()
            if query not in name and query not in desc and query not in uid.lower():
                continue

        results.append({
            "unique_id": uid,
            "name": node.get("name"),
            "resource_type": node.get("resource_type"),
            "description": node.get("description", ""),
            "tags": node.get("tags", []),
            "schema": node.get("schema", ""),
        })

    return jsonify(results)


@bp.route("/tree", methods=["GET"])
def get_file_tree(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    def build_tree(base_path, rel_prefix=""):
        items = []
        try:
            entries = sorted(os.listdir(base_path))
        except PermissionError:
            return items

        for entry in entries:
            if entry.startswith(".") and entry != ".gitignore":
                continue
            if entry in ("__pycache__", "node_modules", ".git", "target", "dbt_packages", "logs"):
                continue

            full_path = os.path.join(base_path, entry)
            rel_path = os.path.join(rel_prefix, entry) if rel_prefix else entry

            item = {"name": entry, "path": rel_path}
            if os.path.isdir(full_path):
                item["type"] = "directory"
                item["children"] = build_tree(full_path, rel_path)
            else:
                item["type"] = "file"
                item["size"] = os.path.getsize(full_path)
            items.append(item)
        return items

    tree = build_tree(project.path)
    return jsonify(tree)
