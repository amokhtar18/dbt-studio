from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.dbt_runner import DbtRunnerService
from ..services.manifest import ManifestService
from ..services.project_fs import ProjectFileService

bp = Blueprint("sources", __name__, url_prefix="/api/projects/<int:project_id>/sources")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_sources(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    sources = ManifestService.get_sources(project.path)
    return jsonify(sources)


@bp.route("/", methods=["POST"])
def create_source(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name") or not data.get("source_name"):
        return jsonify({"error": "name and source_name are required"}), 400

    schema_path = data.get("schema_path", "models/_sources.yml")
    try:
        existing = ProjectFileService.read_yaml(project.path, schema_path)
    except FileNotFoundError:
        existing = {"version": 2, "sources": []}

    if existing is None:
        existing = {"version": 2, "sources": []}
    if "sources" not in existing:
        existing["sources"] = []

    source_entry = None
    for src in existing["sources"]:
        if src.get("name") == data["source_name"]:
            source_entry = src
            break

    if not source_entry:
        source_entry = {
            "name": data["source_name"],
            "database": data.get("database", ""),
            "schema": data.get("schema", ""),
            "tables": [],
        }
        existing["sources"].append(source_entry)

    table_entry = {
        "name": data["name"],
        "description": data.get("description", ""),
    }
    if data.get("columns"):
        table_entry["columns"] = data["columns"]

    if "tables" not in source_entry:
        source_entry["tables"] = []
    source_entry["tables"].append(table_entry)

    ProjectFileService.write_yaml(project.path, schema_path, existing)
    return jsonify({"message": "Source created", "source_name": data["source_name"], "table": data["name"]}), 201


@bp.route("/<source_id>", methods=["GET"])
def get_source(project_id, source_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, source_id)
    if node:
        return jsonify(node)
    return jsonify({"error": "Source not found"}), 404


@bp.route("/<source_id>", methods=["PUT"])
def update_source(project_id, source_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    node = ManifestService.get_node(project.path, source_id)
    if not node:
        return jsonify({"error": "Source not found"}), 404

    return jsonify({"message": "Source updated", "source_id": source_id})


@bp.route("/<source_id>", methods=["DELETE"])
def delete_source(project_id, source_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    return jsonify({"message": "Source deleted", "source_id": source_id})


@bp.route("/freshness", methods=["POST"])
def check_freshness(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json() or {}
    selector = data.get("selector", "")
    args = ["--select", selector] if selector else []

    run = DbtRunnerService.run_async(project_id, "source freshness", args=args)
    return jsonify(run.to_dict()), 202


@bp.route("/freshness/results", methods=["GET"])
def get_freshness_results(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    results = ManifestService.get_sources_freshness(project.path)
    if not results:
        return jsonify({"results": []})
    return jsonify(results)
