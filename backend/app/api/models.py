import os

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.dbt_runner import DbtRunnerService
from ..services.manifest import ManifestService
from ..services.project_fs import ProjectFileService

bp = Blueprint("models", __name__, url_prefix="/api/projects/<int:project_id>/models")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    if not project:
        return None
    return project


@bp.route("/", methods=["GET"])
def list_models(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    nodes = ManifestService.get_nodes(project.path, resource_type="model")
    if not nodes:
        # Fallback: list SQL files from models directory
        models_dir = os.path.join(project.path, "models")
        if os.path.isdir(models_dir):
            models = []
            for root, _dirs, files in os.walk(models_dir):
                for f in files:
                    if f.endswith(".sql"):
                        rel_path = os.path.relpath(os.path.join(root, f), project.path)
                        models.append({
                            "name": os.path.splitext(f)[0],
                            "path": rel_path,
                            "resource_type": "model",
                        })
            return jsonify(models)
    return jsonify(nodes)


@bp.route("/", methods=["POST"])
def create_model(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Model name is required"}), 400

    name = data["name"]
    sql = data.get("sql", "select 1 as id")
    config = data.get("config", {})
    subfolder = data.get("subfolder", "")

    try:
        path = ProjectFileService.create_model(project.path, name, sql, config, subfolder)
        return jsonify({"name": name, "path": path, "message": "Model created"}), 201
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except OSError:
        return jsonify({"error": "Failed to create model"}), 500


@bp.route("/<model_id>", methods=["GET"])
def get_model(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, model_id)
    if node:
        file_path = node.get("original_file_path", "")
        sql = ""
        if file_path:
            try:
                sql = ProjectFileService.read_file(project.path, file_path)
            except FileNotFoundError:
                pass
        return jsonify({**node, "sql": sql})

    # Fallback: treat model_id as a file path or name
    model_path = os.path.join("models", f"{model_id}.sql")
    try:
        sql = ProjectFileService.read_file(project.path, model_path)
        return jsonify({"name": model_id, "sql": sql, "path": model_path})
    except FileNotFoundError:
        return jsonify({"error": "Model not found"}), 404


@bp.route("/<model_id>", methods=["PUT"])
def update_model(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or "sql" not in data:
        return jsonify({"error": "SQL content is required"}), 400

    node = ManifestService.get_node(project.path, model_id)
    if node:
        file_path = node.get("original_file_path", "")
    else:
        file_path = os.path.join("models", f"{model_id}.sql")

    try:
        ProjectFileService.write_file(project.path, file_path, data["sql"])
        return jsonify({"message": "Model updated", "path": file_path})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except OSError:
        return jsonify({"error": "Failed to update model"}), 500


@bp.route("/<model_id>", methods=["DELETE"])
def delete_model(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, model_id)
    if node:
        file_path = node.get("original_file_path", "")
    else:
        file_path = os.path.join("models", f"{model_id}.sql")

    try:
        ProjectFileService.delete_file(project.path, file_path)
        return jsonify({"message": "Model deleted"})
    except FileNotFoundError:
        return jsonify({"error": "Model not found"}), 404


@bp.route("/<model_id>/config", methods=["GET"])
def get_model_config(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, model_id)
    if node:
        return jsonify(node.get("config", {}))
    return jsonify({}), 404


@bp.route("/<model_id>/config", methods=["PUT"])
def update_model_config(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No config provided"}), 400

    node = ManifestService.get_node(project.path, model_id)
    if not node:
        return jsonify({"error": "Model not found in manifest"}), 404

    file_path = node.get("original_file_path", "")
    model_dir = os.path.dirname(file_path)
    schema_info = ProjectFileService.get_schema_yml(project.path, file_path)
    schema_data = schema_info["data"]
    schema_path = schema_info["path"]

    model_name = node.get("name", model_id)
    models_list = schema_data.get("models", [])
    found = False
    for model_entry in models_list:
        if model_entry.get("name") == model_name:
            model_entry["config"] = data
            found = True
            break
    if not found:
        models_list.append({"name": model_name, "config": data})
        schema_data["models"] = models_list

    ProjectFileService.write_yaml(project.path, schema_path, schema_data)
    return jsonify({"message": "Config updated", "config": data})


@bp.route("/<model_id>/compile", methods=["POST"])
def compile_model(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, model_id)
    select = node["name"] if node else model_id

    result = DbtRunnerService.run_command(
        project.path, "compile", ["--select", select]
    )
    return jsonify(result)


@bp.route("/<model_id>/preview", methods=["POST"])
def preview_model(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json() or {}
    limit = data.get("limit", 10)

    node = ManifestService.get_node(project.path, model_id)
    select = node["name"] if node else model_id

    result = DbtRunnerService.run_command(
        project.path, "show", ["--select", select, "--limit", str(limit)]
    )
    return jsonify(result)


@bp.route("/<model_id>/run", methods=["POST"])
def run_model(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, model_id)
    select = node["name"] if node else model_id

    run = DbtRunnerService.run_async(project_id, "run", selector=select)
    return jsonify(run.to_dict()), 202


@bp.route("/<model_id>/columns", methods=["GET"])
def get_model_columns(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    catalog = ManifestService.get_catalog(project.path)
    if not catalog:
        return jsonify([])

    catalog_nodes = catalog.get("nodes", {})
    node_data = catalog_nodes.get(model_id)
    if not node_data:
        return jsonify([])

    columns = node_data.get("columns", {})
    return jsonify([
        {"name": col_name, **col_data}
        for col_name, col_data in columns.items()
    ])


@bp.route("/<model_id>/lineage", methods=["GET"])
def get_model_lineage(project_id, model_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    direction = request.args.get("direction", "both")
    depth = int(request.args.get("depth", 3))
    lineage = ManifestService.get_lineage(project.path, model_id, direction, depth)
    return jsonify(lineage)
