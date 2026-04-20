from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.project_fs import ProjectFileService

bp = Blueprint("governance", __name__, url_prefix="/api/projects/<int:project_id>/governance")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/groups", methods=["GET"])
def list_groups(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    try:
        config = ProjectFileService.get_project_config(project.path)
        groups = config.get("groups", [])
        return jsonify(groups)
    except FileNotFoundError:
        return jsonify([])


@bp.route("/groups", methods=["POST"])
def create_group(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Group name is required"}), 400

    schema_path = data.get("schema_path", "models/_groups.yml")
    try:
        existing = ProjectFileService.read_yaml(project.path, schema_path)
    except FileNotFoundError:
        existing = {"version": 2, "groups": []}

    if existing is None:
        existing = {"version": 2, "groups": []}
    if "groups" not in existing:
        existing["groups"] = []

    group_entry = {
        "name": data["name"],
        "owner": data.get("owner", {"name": "", "email": ""}),
    }
    existing["groups"].append(group_entry)
    ProjectFileService.write_yaml(project.path, schema_path, existing)
    return jsonify({"message": "Group created", "name": data["name"]}), 201


@bp.route("/groups/<group_name>", methods=["PUT"])
def update_group(project_id, group_name):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    return jsonify({"message": "Group updated", "name": group_name})


@bp.route("/contracts", methods=["GET"])
def list_contracts(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    from ..services.manifest import ManifestService

    nodes = ManifestService.get_nodes(project.path, resource_type="model")
    contracts = []
    for node in nodes:
        config = node.get("config", {})
        if config.get("contract", {}).get("enforced"):
            contracts.append({
                "unique_id": node["unique_id"],
                "name": node["name"],
                "contract": config.get("contract", {}),
                "columns": node.get("columns", {}),
            })
    return jsonify(contracts)


@bp.route("/contracts/<model_id>", methods=["PUT"])
def update_contract(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    return jsonify({"message": "Contract updated", "model_id": model_id})


@bp.route("/versions", methods=["GET"])
def list_versions(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    from ..services.manifest import ManifestService

    nodes = ManifestService.get_nodes(project.path, resource_type="model")
    versioned = []
    for node in nodes:
        config = node.get("config", {})
        if config.get("version"):
            versioned.append({
                "unique_id": node["unique_id"],
                "name": node["name"],
                "version": config.get("version"),
            })
    return jsonify(versioned)


@bp.route("/versions/<model_id>", methods=["POST"])
def add_version(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("version"):
        return jsonify({"error": "Version number is required"}), 400

    return jsonify({"message": "Version added", "model_id": model_id, "version": data["version"]})


@bp.route("/access", methods=["GET"])
def list_access(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    from ..services.manifest import ManifestService

    nodes = ManifestService.get_nodes(project.path, resource_type="model")
    access_list = []
    for node in nodes:
        config = node.get("config", {})
        access_list.append({
            "unique_id": node["unique_id"],
            "name": node["name"],
            "access": config.get("access", "protected"),
            "group": config.get("group", ""),
        })
    return jsonify(access_list)


@bp.route("/access/<model_id>", methods=["PUT"])
def update_access(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    return jsonify({"message": "Access updated", "model_id": model_id, "access": data.get("access")})
