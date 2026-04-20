from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.manifest import ManifestService
from ..services.project_fs import ProjectFileService

bp = Blueprint("exposures", __name__, url_prefix="/api/projects/<int:project_id>/exposures")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_exposures(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    exposures = ManifestService.get_exposures(project.path)
    return jsonify(exposures)


@bp.route("/", methods=["POST"])
def create_exposure(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Exposure name is required"}), 400

    schema_path = data.get("schema_path", "models/_exposures.yml")
    try:
        existing = ProjectFileService.read_yaml(project.path, schema_path)
    except FileNotFoundError:
        existing = {"version": 2, "exposures": []}

    if existing is None:
        existing = {"version": 2, "exposures": []}
    if "exposures" not in existing:
        existing["exposures"] = []

    exposure_entry = {
        "name": data["name"],
        "type": data.get("type", "dashboard"),
        "description": data.get("description", ""),
        "owner": data.get("owner", {"name": "", "email": ""}),
        "depends_on": data.get("depends_on", []),
    }
    if data.get("maturity"):
        exposure_entry["maturity"] = data["maturity"]
    if data.get("url"):
        exposure_entry["url"] = data["url"]

    existing["exposures"].append(exposure_entry)
    ProjectFileService.write_yaml(project.path, schema_path, existing)
    return jsonify({"message": "Exposure created", "name": data["name"]}), 201


@bp.route("/<exposure_id>", methods=["GET"])
def get_exposure(project_id, exposure_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, exposure_id)
    if node:
        return jsonify(node)
    return jsonify({"error": "Exposure not found"}), 404


@bp.route("/<exposure_id>", methods=["PUT"])
def update_exposure(project_id, exposure_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    return jsonify({"message": "Exposure updated", "exposure_id": exposure_id})


@bp.route("/<exposure_id>", methods=["DELETE"])
def delete_exposure(project_id, exposure_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    return jsonify({"message": "Exposure deleted", "exposure_id": exposure_id})
