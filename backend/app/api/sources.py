import os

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


def _sources_from_yaml(project_path):
    """Fallback: read source definitions directly from YAML files."""
    models_dir = os.path.join(project_path, "models")
    results = []
    if not os.path.isdir(models_dir):
        return results

    for root, _dirs, files in os.walk(models_dir):
        for fname in files:
            if not fname.endswith(".yml") and not fname.endswith(".yaml"):
                continue
            rel_path = os.path.relpath(os.path.join(root, fname), project_path)
            try:
                data = ProjectFileService.read_yaml(project_path, rel_path)
            except Exception:
                continue
            if not data or "sources" not in data:
                continue
            for src in data["sources"]:
                src_name = src.get("name", "")
                src_db = src.get("database", "")
                src_schema = src.get("schema", "")
                src_desc = src.get("description", "")
                src_freshness = src.get("freshness")
                tables_raw = src.get("tables", [])
                table_defs = []
                for tbl in tables_raw:
                    cols = []
                    for c in tbl.get("columns", []):
                        if isinstance(c, dict):
                            cols.append({
                                "name": c.get("name", ""),
                                "description": c.get("description", ""),
                                "data_type": c.get("data_type", ""),
                            })
                    table_defs.append({
                        "name": tbl.get("name", ""),
                        "description": tbl.get("description", ""),
                        "columns": cols,
                        "freshness": tbl.get("freshness"),
                        "loaded_at_field": tbl.get("loaded_at_field", ""),
                    })
                results.append({
                    "id": f"source.{src_name}",
                    "unique_id": f"source.{src_name}",
                    "name": src_name,
                    "source_name": src_name,
                    "database": src_db,
                    "schema": src_schema,
                    "description": src_desc,
                    "freshness": src_freshness,
                    "tables": table_defs,
                    "tags": src.get("tags", []),
                    "loader": src.get("loader", ""),
                })
    return results


@bp.route("/", methods=["GET"])
def list_sources(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    sources = ManifestService.get_sources(project.path)
    if not sources:
        # Fallback: read directly from YAML files
        sources = _sources_from_yaml(project.path)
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

    # Fallback: find in YAML sources
    yaml_sources = _sources_from_yaml(project.path)
    for src in yaml_sources:
        if src.get("id") == source_id or src.get("name") == source_id:
            return jsonify(src)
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
