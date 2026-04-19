from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.dbt_runner import DbtRunnerService
from ..services.manifest import ManifestService
from ..services.project_fs import ProjectFileService

bp = Blueprint("tests", __name__, url_prefix="/api/projects/<int:project_id>/tests")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_tests(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    nodes = ManifestService.get_nodes(project.path, resource_type="test")
    return jsonify(nodes)


@bp.route("/", methods=["POST"])
def create_test(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Test name is required"}), 400

    name = data["name"]
    sql = data.get("sql", "")
    test_type = data.get("type", "singular")

    if test_type == "singular":
        path = ProjectFileService.create_test(project.path, name, sql)
        return jsonify({"name": name, "path": path, "type": "singular"}), 201
    else:
        # Generic test: add to schema.yml
        model_name = data.get("model")
        column_name = data.get("column")
        if not model_name:
            return jsonify({"error": "Model name required for generic tests"}), 400

        schema_info = ProjectFileService.get_schema_yml(
            project.path, f"models/{model_name}.sql"
        )
        schema_data = schema_info["data"]
        schema_path = schema_info["path"]

        models_list = schema_data.get("models", [])
        target_model = None
        for m in models_list:
            if m.get("name") == model_name:
                target_model = m
                break
        if not target_model:
            target_model = {"name": model_name, "columns": []}
            models_list.append(target_model)
            schema_data["models"] = models_list

        test_def = data.get("test_definition", {"name": name})

        if column_name:
            columns = target_model.get("columns", [])
            target_col = None
            for col in columns:
                if col.get("name") == column_name:
                    target_col = col
                    break
            if not target_col:
                target_col = {"name": column_name, "tests": []}
                columns.append(target_col)
                target_model["columns"] = columns
            if "tests" not in target_col:
                target_col["tests"] = []
            target_col["tests"].append(test_def)
        else:
            if "tests" not in target_model:
                target_model["tests"] = []
            target_model["tests"].append(test_def)

        ProjectFileService.write_yaml(project.path, schema_path, schema_data)
        return jsonify({"name": name, "type": "generic", "model": model_name}), 201


@bp.route("/<test_id>", methods=["GET"])
def get_test(project_id, test_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, test_id)
    if node:
        file_path = node.get("original_file_path", "")
        sql = ""
        if file_path:
            try:
                sql = ProjectFileService.read_file(project.path, file_path)
            except FileNotFoundError:
                pass
        return jsonify({**node, "sql": sql})
    return jsonify({"error": "Test not found"}), 404


@bp.route("/<test_id>", methods=["PUT"])
def update_test(project_id, test_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or "sql" not in data:
        return jsonify({"error": "SQL content is required"}), 400

    node = ManifestService.get_node(project.path, test_id)
    if node:
        file_path = node.get("original_file_path", "")
    else:
        file_path = f"tests/{test_id}.sql"

    try:
        ProjectFileService.write_file(project.path, file_path, data["sql"])
        return jsonify({"message": "Test updated"})
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except OSError:
        return jsonify({"error": "Failed to update test"}), 500


@bp.route("/<test_id>", methods=["DELETE"])
def delete_test(project_id, test_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    node = ManifestService.get_node(project.path, test_id)
    if node:
        file_path = node.get("original_file_path", "")
    else:
        file_path = f"tests/{test_id}.sql"

    try:
        ProjectFileService.delete_file(project.path, file_path)
        return jsonify({"message": "Test deleted"})
    except FileNotFoundError:
        return jsonify({"error": "Test not found"}), 404


@bp.route("/run", methods=["POST"])
def run_tests(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json() or {}
    selector = data.get("selector", "")
    flags = data.get("flags", {})

    run = DbtRunnerService.run_async(
        project_id, "test", selector=selector, flags=flags
    )
    return jsonify(run.to_dict()), 202


@bp.route("/results", methods=["GET"])
def get_test_results(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    results = ManifestService.get_run_results(project.path)
    if not results:
        return jsonify({"results": []})

    test_results = [
        r for r in results.get("results", [])
        if r.get("unique_id", "").startswith("test.")
    ]
    return jsonify({"results": test_results})
