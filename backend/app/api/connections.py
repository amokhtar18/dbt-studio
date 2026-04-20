"""
API endpoints for database source connections:
  - test connectivity
  - browse schemas/tables/columns
  - create dbt source + model from selected tables
"""

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models.project import Project
from ..services.db_connector import DatabaseConnector
from ..services.project_fs import ProjectFileService

bp = Blueprint(
    "connections",
    __name__,
    url_prefix="/api/projects/<int:project_id>/connections",
)


def _get_project_or_404(project_id):
    project = db.session.get(Project, project_id)
    return project


def _connector_from_payload(data):
    return DatabaseConnector(
        {
            "db_type": data.get("db_type", ""),
            "host": data.get("host", "localhost"),
            "port": data.get("port"),
            "database": data.get("database", ""),
            "username": data.get("username", ""),
            "password": data.get("password", ""),
            "schema": data.get("schema", ""),
            "service_name": data.get("service_name", ""),
            "oracle_mode": data.get("oracle_mode", "thin"),
            "oracle_client_path": data.get("oracle_client_path", ""),
            "options": data.get("options", {}),
        }
    )


# ── Test connection ──────────────────────────────────────────────────────
@bp.route("/test", methods=["POST"])
def test_connection(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    if not data or not data.get("db_type"):
        return jsonify({"error": "db_type is required"}), 400

    try:
        connector = _connector_from_payload(data)
        connector.test_connection()
        return jsonify({"success": True, "message": "Connection successful"})
    except ImportError as exc:
        return jsonify({"success": False, "message": str(exc)}), 400
    except Exception as exc:
        return jsonify({"success": False, "message": str(exc)}), 400


# ── List schemas ─────────────────────────────────────────────────────────
@bp.route("/schemas", methods=["POST"])
def list_schemas(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    try:
        connector = _connector_from_payload(data)
        schemas = connector.get_schemas()
        return jsonify(schemas)
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


# ── List tables ──────────────────────────────────────────────────────────
@bp.route("/tables", methods=["POST"])
def list_tables(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    schema = data.get("schema", "")
    try:
        connector = _connector_from_payload(data)
        tables = connector.get_tables(schema=schema)
        return jsonify(tables)
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


# ── List columns for a table ────────────────────────────────────────────
@bp.route("/columns", methods=["POST"])
def list_columns(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    table = data.get("table", "")
    schema = data.get("schema", "")
    if not table:
        return jsonify({"error": "table is required"}), 400

    try:
        connector = _connector_from_payload(data)
        columns = connector.get_columns(table, schema=schema)
        return jsonify(columns)
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


# ── Preview table data ──────────────────────────────────────────────────
@bp.route("/preview", methods=["POST"])
def preview_table(project_id):
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    table = data.get("table", "")
    schema = data.get("schema", "")
    limit = min(data.get("limit", 100), 500)
    if not table:
        return jsonify({"error": "table is required"}), 400

    try:
        connector = _connector_from_payload(data)
        result = connector.preview_table(table, schema=schema, limit=limit)
        return jsonify(result)
    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


# ── Create source YAML from connection ──────────────────────────────────
@bp.route("/create-source", methods=["POST"])
def create_source_from_connection(project_id):
    """
    Introspect the DB, create the dbt source YAML with tables & columns.
    Payload: connection config + source_name + tables (list of table names)
    """
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    source_name = data.get("source_name", "")
    selected_tables = data.get("tables", [])
    schema = data.get("schema", "")

    if not source_name:
        return jsonify({"error": "source_name is required"}), 400
    if not selected_tables:
        return jsonify({"error": "At least one table is required"}), 400

    try:
        connector = _connector_from_payload(data)

        # Build table definitions with columns
        table_defs = []
        for tbl_name in selected_tables:
            cols = connector.get_columns(tbl_name, schema=schema)
            col_defs = [
                {"name": c["name"].lower(), "description": "", "data_type": c.get("data_type", "")}
                for c in cols
            ]
            table_defs.append(
                {"name": tbl_name.lower(), "description": "", "columns": col_defs}
            )

        # Write _sources.yml
        schema_path = "models/_sources.yml"
        try:
            existing = ProjectFileService.read_yaml(project.path, schema_path)
        except FileNotFoundError:
            existing = {"version": 2, "sources": []}

        if existing is None:
            existing = {"version": 2, "sources": []}
        if "sources" not in existing:
            existing["sources"] = []

        # Upsert source entry
        source_entry = None
        for src in existing["sources"]:
            if src.get("name") == source_name:
                source_entry = src
                break

        if not source_entry:
            source_entry = {
                "name": source_name,
                "database": data.get("database", ""),
                "schema": schema or "",
                "tables": [],
            }
            existing["sources"].append(source_entry)

        # Add tables (skip duplicates)
        existing_table_names = {t["name"] for t in source_entry.get("tables", [])}
        for td in table_defs:
            if td["name"] not in existing_table_names:
                source_entry.setdefault("tables", []).append(td)

        ProjectFileService.write_yaml(project.path, schema_path, existing)

        return jsonify(
            {
                "message": "Source created",
                "source_name": source_name,
                "tables": [t["name"] for t in table_defs],
            }
        ), 201

    except Exception as exc:
        return jsonify({"error": str(exc)}), 400


# ── Generate model SQL from source tables ───────────────────────────────
@bp.route("/generate-model", methods=["POST"])
def generate_model(project_id):
    """
    No-code wizard: generate a dbt model SQL file from selected source tables.
    Payload:
      - connection config
      - source_name: str
      - model_name: str
      - tables: [{table, alias?, columns?: [col_name], filter?}]
      - join_type?: 'none' | 'inner' | 'left' | 'right'
      - join_on?: str  (join condition for multi-table)
      - materialization?: str
      - subfolder?: str
    """
    project = _get_project_or_404(project_id)
    if not project:
        return jsonify({"error": "Project not found"}), 404

    data = request.get_json()
    source_name = data.get("source_name", "")
    model_name = data.get("model_name", "")
    tables = data.get("tables", [])
    join_type = data.get("join_type", "none")
    join_on = data.get("join_on", "")
    materialization = data.get("materialization", "view")
    subfolder = data.get("subfolder", "")

    if not model_name:
        return jsonify({"error": "model_name is required"}), 400
    if not tables:
        return jsonify({"error": "At least one table config is required"}), 400

    try:
        connector = _connector_from_payload(data)
        schema = data.get("schema", "")

        # Build SQL
        lines = []
        lines.append("{{")
        lines.append("  config(")
        lines.append(f"    materialized='{materialization}'")
        lines.append("  )")
        lines.append("}}")
        lines.append("")

        # CTE per table
        cte_names = []
        for i, tbl_cfg in enumerate(tables):
            tbl_name = tbl_cfg.get("table", "")
            alias = tbl_cfg.get("alias", tbl_name)
            selected_cols = tbl_cfg.get("columns", [])
            where_filter = tbl_cfg.get("filter", "")

            # If no columns specified, fetch all from DB
            if not selected_cols:
                db_cols = connector.get_columns(tbl_name, schema=schema)
                selected_cols = [c["name"].lower() for c in db_cols]

            col_list = ",\n        ".join(selected_cols) if selected_cols else "*"
            source_ref = f"{{{{ source('{source_name}', '{tbl_name.lower()}') }}}}"

            cte_sql = f"    select\n        {col_list}\n    from {source_ref}"
            if where_filter:
                cte_sql += f"\n    where {where_filter}"

            cte_names.append(alias)
            if i == 0:
                lines.append(f"with {alias} as (")
            else:
                lines.append(f"),")
                lines.append(f"")
                lines.append(f"{alias} as (")
            lines.append(cte_sql)

        if len(tables) > 0:
            lines.append(")")
            lines.append("")

        # Final select
        if len(cte_names) == 1:
            lines.append(f"select * from {cte_names[0]}")
        elif len(cte_names) > 1 and join_type != "none" and join_on:
            lines.append(f"select *")
            lines.append(f"from {cte_names[0]}")
            for cte in cte_names[1:]:
                lines.append(f"{join_type} join {cte} on {join_on}")
        else:
            lines.append(f"select * from {cte_names[0]}")

        sql = "\n".join(lines) + "\n"

        # Create the model file
        path = ProjectFileService.create_model(
            project.path,
            model_name,
            sql,
            config=None,  # config is inline in the SQL
            subfolder=subfolder,
        )

        return jsonify(
            {"message": "Model created", "name": model_name, "path": path, "sql": sql}
        ), 201

    except Exception as exc:
        return jsonify({"error": str(exc)}), 400
