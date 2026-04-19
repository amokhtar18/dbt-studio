import subprocess

from flask import Blueprint, jsonify, request

bp = Blueprint("settings", __name__, url_prefix="/api/settings")


@bp.route("/", methods=["GET"])
def get_settings():
    from flask import current_app

    return jsonify({
        "dbt_projects_dir": current_app.config["DBT_PROJECTS_DIR"],
        "auth_enabled": current_app.config.get("AUTH_ENABLED", False),
        "debug": current_app.config.get("DEBUG", False),
    })


@bp.route("/", methods=["PUT"])
def update_settings():
    data = request.get_json()
    if not data:
        return jsonify({"error": "No data provided"}), 400

    from flask import current_app

    if "dbt_projects_dir" in data:
        current_app.config["DBT_PROJECTS_DIR"] = data["dbt_projects_dir"]

    return jsonify({"message": "Settings updated"})


@bp.route("/adapters", methods=["GET"])
def list_adapters():
    adapters = [
        {"name": "dbt-postgres", "display_name": "PostgreSQL", "installed": _is_installed("dbt-postgres")},
        {"name": "dbt-duckdb", "display_name": "DuckDB", "installed": _is_installed("dbt-duckdb")},
        {"name": "dbt-snowflake", "display_name": "Snowflake", "installed": _is_installed("dbt-snowflake")},
        {"name": "dbt-bigquery", "display_name": "BigQuery", "installed": _is_installed("dbt-bigquery")},
        {"name": "dbt-redshift", "display_name": "Redshift", "installed": _is_installed("dbt-redshift")},
        {"name": "dbt-databricks", "display_name": "Databricks", "installed": _is_installed("dbt-databricks")},
        {"name": "dbt-trino", "display_name": "Trino", "installed": _is_installed("dbt-trino")},
        {"name": "dbt-spark", "display_name": "Spark", "installed": _is_installed("dbt-spark")},
    ]
    return jsonify(adapters)


@bp.route("/adapters/install", methods=["POST"])
def install_adapter():
    data = request.get_json()
    if not data or not data.get("adapter"):
        return jsonify({"error": "Adapter name is required"}), 400

    adapter = data["adapter"]
    allowed_adapters = [
        "dbt-postgres", "dbt-duckdb", "dbt-snowflake", "dbt-bigquery",
        "dbt-redshift", "dbt-databricks", "dbt-trino", "dbt-spark",
    ]
    if adapter not in allowed_adapters:
        return jsonify({"error": f"Unknown adapter: {adapter}"}), 400

    try:
        result = subprocess.run(
            ["pip", "install", adapter],
            capture_output=True,
            text=True,
            timeout=120,
        )
        if result.returncode == 0:
            return jsonify({"message": f"{adapter} installed successfully"})
        return jsonify({"error": f"Installation failed: {result.stderr}"}), 500
    except subprocess.TimeoutExpired:
        return jsonify({"error": "Installation timed out"}), 500
    except OSError:
        return jsonify({"error": "Failed to run installer"}), 500


@bp.route("/dbt-versions", methods=["GET"])
def list_dbt_versions():
    try:
        result = subprocess.run(
            ["dbt", "--version"],
            capture_output=True,
            text=True,
            timeout=10,
        )
        version_info = result.stdout.strip() if result.returncode == 0 else "unknown"
    except (subprocess.TimeoutExpired, FileNotFoundError):
        version_info = "dbt not found"

    return jsonify({
        "installed": version_info,
        "available": ["1.7", "1.8", "1.9"],
    })


def _is_installed(package_name):
    try:
        result = subprocess.run(
            ["pip", "show", package_name],
            capture_output=True,
            text=True,
            timeout=10,
        )
        return result.returncode == 0
    except (subprocess.TimeoutExpired, FileNotFoundError):
        return False
