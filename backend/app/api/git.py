from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.git_service import GitService

bp = Blueprint("git", __name__, url_prefix="/api/projects/<int:project_id>/git")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/status", methods=["GET"])
def get_status(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    try:
        status = GitService.get_status(project.path)
        return jsonify(status)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/stage", methods=["POST"])
def stage_files(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("files"):
        return jsonify({"error": "Files list is required"}), 400

    try:
        result = GitService.stage_files(project.path, data["files"])
        return jsonify(result)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/commit", methods=["POST"])
def commit(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("message"):
        return jsonify({"error": "Commit message is required"}), 400

    try:
        result = GitService.commit(project.path, data["message"])
        return jsonify(result)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/branches", methods=["GET"])
def list_branches(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    try:
        branches = GitService.get_branches(project.path)
        return jsonify(branches)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/branches", methods=["POST"])
def create_branch(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Branch name is required"}), 400

    try:
        result = GitService.create_branch(project.path, data["name"])
        return jsonify(result), 201
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/checkout", methods=["POST"])
def checkout_branch(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("branch"):
        return jsonify({"error": "Branch name is required"}), 400

    try:
        result = GitService.checkout_branch(project.path, data["branch"])
        return jsonify(result)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/diff", methods=["GET"])
def get_diff(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    file_path = request.args.get("file")
    try:
        result = GitService.get_diff(project.path, file_path)
        return jsonify(result)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/log", methods=["GET"])
def get_log(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    limit = request.args.get("limit", 50, type=int)
    try:
        commits = GitService.get_log(project.path, limit)
        return jsonify(commits)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/pull", methods=["POST"])
def pull(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    try:
        result = GitService.pull(project.path)
        return jsonify(result)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@bp.route("/push", methods=["POST"])
def push(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    try:
        result = GitService.push(project.path)
        return jsonify(result)
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
