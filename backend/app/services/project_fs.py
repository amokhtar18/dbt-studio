import os
import shutil

from ruamel.yaml import YAML

yaml = YAML()
yaml.preserve_quotes = True
yaml.default_flow_style = False


def _safe_path(base_path, relative_path):
    """Ensure the resolved path stays within the base directory."""
    base = os.path.realpath(base_path)
    full = os.path.realpath(os.path.join(base, relative_path))
    if not full.startswith(base + os.sep) and full != base:
        raise ValueError(f"Path traversal detected: {relative_path}")
    return full


class ProjectFileService:
    @staticmethod
    def list_files(project_path, subdir=""):
        target_path = _safe_path(project_path, subdir) if subdir else project_path
        if not os.path.isdir(target_path):
            return []

        result = []
        for entry in sorted(os.listdir(target_path)):
            if entry.startswith(".") and entry not in (".gitignore",):
                continue
            if entry in ("__pycache__", "node_modules", ".git"):
                continue
            full_path = os.path.join(target_path, entry)
            rel_path = os.path.relpath(full_path, project_path)
            item = {
                "name": entry,
                "path": rel_path,
                "is_dir": os.path.isdir(full_path),
            }
            if os.path.isdir(full_path):
                item["children"] = []
            else:
                item["size"] = os.path.getsize(full_path)
            result.append(item)
        return result

    @staticmethod
    def read_file(project_path, relative_path):
        full_path = _safe_path(project_path, relative_path)
        if not os.path.isfile(full_path):
            raise FileNotFoundError(f"File not found: {relative_path}")
        with open(full_path, "r", encoding="utf-8") as f:
            return f.read()

    @staticmethod
    def write_file(project_path, relative_path, content):
        full_path = _safe_path(project_path, relative_path)
        os.makedirs(os.path.dirname(full_path), exist_ok=True)
        with open(full_path, "w", encoding="utf-8") as f:
            f.write(content)
        return True

    @staticmethod
    def delete_file(project_path, relative_path):
        full_path = _safe_path(project_path, relative_path)
        if not os.path.exists(full_path):
            raise FileNotFoundError(f"File not found: {relative_path}")
        if os.path.isdir(full_path):
            shutil.rmtree(full_path)
        else:
            os.remove(full_path)
        return True

    @staticmethod
    def rename_file(project_path, old_path, new_path):
        old_full = _safe_path(project_path, old_path)
        new_full = _safe_path(project_path, new_path)
        if not os.path.exists(old_full):
            raise FileNotFoundError(f"File not found: {old_path}")
        os.makedirs(os.path.dirname(new_full), exist_ok=True)
        os.rename(old_full, new_full)

        old_name = os.path.splitext(os.path.basename(old_path))[0]
        new_name = os.path.splitext(os.path.basename(new_path))[0]
        if old_name != new_name:
            ProjectFileService._update_refs(project_path, old_name, new_name)
        return True

    @staticmethod
    def _update_refs(project_path, old_name, new_name):
        """Update ref() calls in SQL files when a model is renamed."""
        models_dir = os.path.join(project_path, "models")
        if not os.path.isdir(models_dir):
            return
        for root, _dirs, files in os.walk(models_dir):
            for fname in files:
                if fname.endswith(".sql"):
                    fpath = os.path.join(root, fname)
                    try:
                        with open(fpath, "r", encoding="utf-8") as f:
                            content = f.read()
                        old_ref = f"ref('{old_name}')"
                        new_ref = f"ref('{new_name}')"
                        old_ref2 = f'ref("{old_name}")'
                        new_ref2 = f'ref("{new_name}")'
                        if old_ref in content or old_ref2 in content:
                            content = content.replace(old_ref, new_ref)
                            content = content.replace(old_ref2, new_ref2)
                            with open(fpath, "w", encoding="utf-8") as f:
                                f.write(content)
                    except OSError:
                        continue

    @staticmethod
    def read_yaml(project_path, relative_path):
        full_path = _safe_path(project_path, relative_path)
        if not os.path.isfile(full_path):
            raise FileNotFoundError(f"YAML file not found: {relative_path}")
        with open(full_path, "r", encoding="utf-8") as f:
            return yaml.load(f)

    @staticmethod
    def write_yaml(project_path, relative_path, data):
        full_path = _safe_path(project_path, relative_path)
        os.makedirs(os.path.dirname(full_path), exist_ok=True)
        with open(full_path, "w", encoding="utf-8") as f:
            yaml.dump(data, f)
        return True

    @staticmethod
    def get_project_config(project_path):
        return ProjectFileService.read_yaml(project_path, "dbt_project.yml")

    @staticmethod
    def update_project_config(project_path, updates):
        config = ProjectFileService.read_yaml(project_path, "dbt_project.yml")
        if config is None:
            config = {}
        for key, value in updates.items():
            config[key] = value
        ProjectFileService.write_yaml(project_path, "dbt_project.yml", config)
        return config

    @staticmethod
    def get_profiles(project_path):
        profiles_path = "profiles.yml"
        full_path = os.path.join(project_path, profiles_path)
        if not os.path.isfile(full_path):
            home_profiles = os.path.expanduser("~/.dbt/profiles.yml")
            if os.path.isfile(home_profiles):
                with open(home_profiles, "r", encoding="utf-8") as f:
                    return yaml.load(f)
            return {}
        return ProjectFileService.read_yaml(project_path, profiles_path)

    @staticmethod
    def update_profiles(project_path, data):
        ProjectFileService.write_yaml(project_path, "profiles.yml", data)
        return data

    @staticmethod
    def get_packages(project_path):
        for fname in ("packages.yml", "dependencies.yml"):
            full_path = os.path.join(project_path, fname)
            if os.path.isfile(full_path):
                return ProjectFileService.read_yaml(project_path, fname)
        return {"packages": []}

    @staticmethod
    def update_packages(project_path, data):
        ProjectFileService.write_yaml(project_path, "packages.yml", data)
        return data

    @staticmethod
    def create_model(project_path, name, sql, config=None, subfolder=""):
        models_dir = os.path.join("models", subfolder) if subfolder else "models"
        sql_path = os.path.join(models_dir, f"{name}.sql")

        content = ""
        if config:
            config_lines = []
            for key, value in config.items():
                if isinstance(value, str):
                    config_lines.append(f"  {key}='{value}'")
                else:
                    config_lines.append(f"  {key}={value}")
            if config_lines:
                content = "{{\n  config(\n" + ",\n".join(config_lines) + "\n  )\n}}\n\n"
        content += sql

        ProjectFileService.write_file(project_path, sql_path, content)

        schema_path = os.path.join(models_dir, "_schema.yml")
        full_schema_path = os.path.join(project_path, schema_path)
        if os.path.isfile(full_schema_path):
            schema = ProjectFileService.read_yaml(project_path, schema_path)
        else:
            schema = {"version": 2, "models": []}

        if schema is None:
            schema = {"version": 2, "models": []}
        if "models" not in schema:
            schema["models"] = []

        model_entry = {"name": name, "description": "", "columns": []}
        schema["models"].append(model_entry)
        ProjectFileService.write_yaml(project_path, schema_path, schema)

        return sql_path

    @staticmethod
    def create_test(project_path, name, sql):
        test_path = os.path.join("tests", f"{name}.sql")
        ProjectFileService.write_file(project_path, test_path, sql)
        return test_path

    @staticmethod
    def create_seed(project_path, name, csv_content):
        seed_path = os.path.join("seeds", f"{name}.csv")
        ProjectFileService.write_file(project_path, seed_path, csv_content)
        return seed_path

    @staticmethod
    def create_snapshot(project_path, name, config):
        strategy = config.get("strategy", "timestamp")
        unique_key = config.get("unique_key", "id")
        source_model = config.get("source_model", "ref('source_model')")
        updated_at = config.get("updated_at", "updated_at")

        sql = f"""{{% snapshot {name} %}}

{{{{
    config(
        target_schema='snapshots',
        unique_key='{unique_key}',
        strategy='{strategy}',"""

        if strategy == "timestamp":
            sql += f"""
        updated_at='{updated_at}',"""

        sql += f"""
    )
}}}}

select * from {{{{ {source_model} }}}}

{{% endsnapshot %}}
"""
        snapshot_path = os.path.join("snapshots", f"{name}.sql")
        ProjectFileService.write_file(project_path, snapshot_path, sql)
        return snapshot_path

    @staticmethod
    def create_macro(project_path, name, sql):
        macro_path = os.path.join("macros", f"{name}.sql")
        if not sql.strip().startswith("{%"):
            sql = f"""{{% macro {name}() %}}

{sql}

{{% endmacro %}}
"""
        ProjectFileService.write_file(project_path, macro_path, sql)
        return macro_path

    @staticmethod
    def create_analysis(project_path, name, sql):
        analysis_path = os.path.join("analyses", f"{name}.sql")
        ProjectFileService.write_file(project_path, analysis_path, sql)
        return analysis_path

    @staticmethod
    def get_schema_yml(project_path, model_path):
        model_dir = os.path.dirname(model_path)
        schema_path = os.path.join(model_dir, "_schema.yml")
        full_path = os.path.join(project_path, schema_path)

        if not os.path.isfile(full_path):
            schema_path2 = os.path.join(model_dir, "schema.yml")
            full_path2 = os.path.join(project_path, schema_path2)
            if os.path.isfile(full_path2):
                schema_path = schema_path2
            else:
                default_schema = {"version": 2, "models": []}
                ProjectFileService.write_yaml(project_path, schema_path, default_schema)
                return {"path": schema_path, "data": default_schema}

        data = ProjectFileService.read_yaml(project_path, schema_path)
        return {"path": schema_path, "data": data}

    @staticmethod
    def update_schema_yml(project_path, schema_path, data):
        ProjectFileService.write_yaml(project_path, schema_path, data)
        return data
