import os

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.dbt_runner import DbtRunnerService
from ..services.manifest import ManifestService
from ..services.project_fs import ProjectFileService

bp = Blueprint("docs", __name__, url_prefix="/api/projects/<int:project_id>/docs")


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


@bp.route("/", methods=["GET"])
def list_docs(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    manifest = ManifestService.parse_manifest(project.path)
    if not manifest:
        return jsonify([])

    docs = manifest.get("docs", {})
    result = []
    for uid, doc in docs.items():
        result.append({
            "unique_id": uid,
            "name": doc.get("name"),
            "block_contents": doc.get("block_contents", ""),
            "package_name": doc.get("package_name"),
            "path": doc.get("path", ""),
            "original_file_path": doc.get("original_file_path", ""),
        })
    return jsonify(result)


@bp.route("/", methods=["POST"])
def create_doc(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "Doc block name is required"}), 400

    name = data["name"]
    content = data.get("content", "")
    filename = data.get("filename", f"{name}.md")

    doc_content = f"""{{% docs {name} %}}

{content}

{{% enddocs %}}
"""
    doc_path = os.path.join("models", "docs", filename)
    ProjectFileService.write_file(project.path, doc_path, doc_content)
    return jsonify({"name": name, "path": doc_path}), 201


@bp.route("/<doc_id>", methods=["GET"])
def get_doc(project_id, doc_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    manifest = ManifestService.parse_manifest(project.path)
    if not manifest:
        return jsonify({"error": "Doc not found"}), 404

    doc = manifest.get("docs", {}).get(doc_id)
    if not doc:
        return jsonify({"error": "Doc not found"}), 404
    return jsonify(doc)


@bp.route("/<doc_id>", methods=["PUT"])
def update_doc(project_id, doc_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    manifest = ManifestService.parse_manifest(project.path)
    if not manifest:
        return jsonify({"error": "Doc not found"}), 404

    doc = manifest.get("docs", {}).get(doc_id)
    if not doc:
        return jsonify({"error": "Doc not found"}), 404

    file_path = doc.get("original_file_path", "")
    if file_path and data.get("content") is not None:
        name = doc.get("name", "")
        new_content = f"""{{% docs {name} %}}

{data['content']}

{{% enddocs %}}
"""
        try:
            ProjectFileService.write_file(project.path, file_path, new_content)
            return jsonify({"message": "Doc updated"})
        except (ValueError, OSError):
            return jsonify({"error": "Failed to update doc"}), 500

    return jsonify({"message": "Doc updated"})


@bp.route("/<doc_id>", methods=["DELETE"])
def delete_doc(project_id, doc_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    manifest = ManifestService.parse_manifest(project.path)
    if manifest:
        doc = manifest.get("docs", {}).get(doc_id)
        if doc:
            file_path = doc.get("original_file_path", "")
            if file_path:
                try:
                    ProjectFileService.delete_file(project.path, file_path)
                except FileNotFoundError:
                    pass

    return jsonify({"message": "Doc deleted"})


@bp.route("/generate", methods=["POST"])
def generate_docs(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    run = DbtRunnerService.run_async(project_id, "docs generate")
    return jsonify(run.to_dict()), 202


@bp.route("/catalog", methods=["GET"])
def get_catalog(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    catalog = ManifestService.get_catalog(project.path)
    if not catalog:
        return jsonify({"error": "Catalog not found. Run 'dbt docs generate' first."}), 404
    return jsonify(catalog)


@bp.route("/descriptions", methods=["GET"])
def get_descriptions(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    manifest = ManifestService.parse_manifest(project.path)
    if not manifest:
        return jsonify({"models": {}})

    descriptions = {}
    for uid, node in manifest.get("nodes", {}).items():
        if node.get("resource_type") == "model":
            model_desc = {
                "description": node.get("description", ""),
                "columns": {},
            }
            for col_name, col_data in node.get("columns", {}).items():
                model_desc["columns"][col_name] = col_data.get("description", "")
            descriptions[node.get("name")] = model_desc

    return jsonify({"models": descriptions})


@bp.route("/descriptions", methods=["PUT"])
def update_descriptions(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    updates = data.get("models", {})
    for model_name, model_data in updates.items():
        model_path = f"models/{model_name}.sql"
        schema_info = ProjectFileService.get_schema_yml(project.path, model_path)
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

        if "description" in model_data:
            target_model["description"] = model_data["description"]

        if "columns" in model_data:
            existing_columns = target_model.get("columns", [])
            for col_name, col_desc in model_data["columns"].items():
                found = False
                for col in existing_columns:
                    if col.get("name") == col_name:
                        col["description"] = col_desc
                        found = True
                        break
                if not found:
                    existing_columns.append({"name": col_name, "description": col_desc})
            target_model["columns"] = existing_columns

        ProjectFileService.write_yaml(project.path, schema_path, schema_data)

    return jsonify({"message": "Descriptions updated"})
