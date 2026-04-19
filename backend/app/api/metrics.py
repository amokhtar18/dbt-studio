from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.manifest import ManifestService
from ..services.project_fs import ProjectFileService

bp = Blueprint("metrics", __name__, url_prefix="/api/projects/<int:project_id>/metrics")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_metrics(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    metrics = ManifestService.get_metrics(project.path)
    return jsonify(metrics)


@bp.route("/", methods=["POST"])
def create_metric(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Metric name is required"}), 400

    schema_path = data.get("schema_path", "models/_metrics.yml")
    try:
        existing = ProjectFileService.read_yaml(project.path, schema_path)
    except FileNotFoundError:
        existing = {"version": 2, "metrics": []}

    if existing is None:
        existing = {"version": 2, "metrics": []}
    if "metrics" not in existing:
        existing["metrics"] = []

    metric_entry = {
        "name": data["name"],
        "label": data.get("label", data["name"]),
        "description": data.get("description", ""),
        "type": data.get("type", "simple"),
    }

    if data.get("type_params"):
        metric_entry["type_params"] = data["type_params"]
    if data.get("filter"):
        metric_entry["filter"] = data["filter"]

    existing["metrics"].append(metric_entry)
    ProjectFileService.write_yaml(project.path, schema_path, existing)
    return jsonify({"message": "Metric created", "name": data["name"]}), 201


@bp.route("/<metric_id>", methods=["GET"])
def get_metric(project_id, metric_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, metric_id)
    if node:
        return jsonify(node)
    return jsonify({"error": "Metric not found"}), 404


@bp.route("/<metric_id>", methods=["PUT"])
def update_metric(project_id, metric_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    return jsonify({"message": "Metric updated", "metric_id": metric_id})


@bp.route("/<metric_id>", methods=["DELETE"])
def delete_metric(project_id, metric_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    return jsonify({"message": "Metric deleted", "metric_id": metric_id})


@bp.route("/semantic-models", methods=["GET"])
def list_semantic_models(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    manifest = ManifestService.parse_manifest(project.path)
    if not manifest:
        return jsonify([])

    semantic_models = manifest.get("semantic_models", {})
    result = []
    for uid, sm in semantic_models.items():
        result.append({
            "unique_id": uid,
            "name": sm.get("name"),
            "description": sm.get("description", ""),
            "model": sm.get("model", ""),
            "entities": sm.get("entities", []),
            "measures": sm.get("measures", []),
            "dimensions": sm.get("dimensions", []),
        })
    return jsonify(result)


@bp.route("/semantic-models", methods=["POST"])
def create_semantic_model(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Semantic model name is required"}), 400

    schema_path = data.get("schema_path", "models/_semantic_models.yml")
    try:
        existing = ProjectFileService.read_yaml(project.path, schema_path)
    except FileNotFoundError:
        existing = {"version": 2, "semantic_models": []}

    if existing is None:
        existing = {"version": 2, "semantic_models": []}
    if "semantic_models" not in existing:
        existing["semantic_models"] = []

    sm_entry = {
        "name": data["name"],
        "description": data.get("description", ""),
        "model": data.get("model", ""),
        "entities": data.get("entities", []),
        "measures": data.get("measures", []),
        "dimensions": data.get("dimensions", []),
    }
    existing["semantic_models"].append(sm_entry)
    ProjectFileService.write_yaml(project.path, schema_path, existing)
    return jsonify({"message": "Semantic model created", "name": data["name"]}), 201


@bp.route("/saved-queries", methods=["GET"])
def list_saved_queries(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    manifest = ManifestService.parse_manifest(project.path)
    if not manifest:
        return jsonify([])

    saved_queries = manifest.get("saved_queries", {})
    result = []
    for uid, sq in saved_queries.items():
        result.append({
            "unique_id": uid,
            "name": sq.get("name"),
            "description": sq.get("description", ""),
            "query_params": sq.get("query_params", {}),
        })
    return jsonify(result)


@bp.route("/saved-queries", methods=["POST"])
def create_saved_query(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Saved query name is required"}), 400

    schema_path = data.get("schema_path", "models/_saved_queries.yml")
    try:
        existing = ProjectFileService.read_yaml(project.path, schema_path)
    except FileNotFoundError:
        existing = {"version": 2, "saved_queries": []}

    if existing is None:
        existing = {"version": 2, "saved_queries": []}
    if "saved_queries" not in existing:
        existing["saved_queries"] = []

    sq_entry = {
        "name": data["name"],
        "description": data.get("description", ""),
        "query_params": data.get("query_params", {}),
    }
    existing["saved_queries"].append(sq_entry)
    ProjectFileService.write_yaml(project.path, schema_path, existing)
    return jsonify({"message": "Saved query created", "name": data["name"]}), 201
