import json
import os
import threading
import time


class ManifestService:
    _cache = {}
    _cache_times = {}
    _lock = threading.Lock()
    CACHE_TTL = 30  # seconds

    @classmethod
    def _get_artifact(cls, project_path, filename):
        artifact_path = os.path.join(project_path, "target", filename)
        if not os.path.isfile(artifact_path):
            return None

        mtime = os.path.getmtime(artifact_path)
        cache_key = f"{artifact_path}:{filename}"

        with cls._lock:
            if cache_key in cls._cache:
                cached_time = cls._cache_times.get(cache_key, 0)
                if mtime <= cached_time and (time.time() - cached_time) < cls.CACHE_TTL:
                    return cls._cache[cache_key]

        with open(artifact_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        with cls._lock:
            cls._cache[cache_key] = data
            cls._cache_times[cache_key] = mtime

        return data

    @classmethod
    def invalidate_cache(cls, project_path):
        with cls._lock:
            keys_to_remove = [k for k in cls._cache if k.startswith(project_path)]
            for k in keys_to_remove:
                del cls._cache[k]
                cls._cache_times.pop(k, None)

    @classmethod
    def parse_manifest(cls, project_path):
        return cls._get_artifact(project_path, "manifest.json")

    @classmethod
    def get_nodes(cls, project_path, resource_type=None):
        manifest = cls.parse_manifest(project_path)
        if not manifest:
            return []

        nodes = manifest.get("nodes", {})
        result = []
        for unique_id, node in nodes.items():
            if resource_type and node.get("resource_type") != resource_type:
                continue
            result.append({
                "unique_id": unique_id,
                "name": node.get("name"),
                "resource_type": node.get("resource_type"),
                "package_name": node.get("package_name"),
                "schema": node.get("schema"),
                "database": node.get("database"),
                "description": node.get("description", ""),
                "tags": node.get("tags", []),
                "depends_on": node.get("depends_on", {}),
                "config": node.get("config", {}),
                "path": node.get("path", ""),
                "original_file_path": node.get("original_file_path", ""),
                "columns": node.get("columns", {}),
            })
        return result

    @classmethod
    def get_node(cls, project_path, unique_id):
        manifest = cls.parse_manifest(project_path)
        if not manifest:
            return None

        node = manifest.get("nodes", {}).get(unique_id)
        if not node:
            node = manifest.get("sources", {}).get(unique_id)
        if not node:
            node = manifest.get("exposures", {}).get(unique_id)
        if not node:
            node = manifest.get("metrics", {}).get(unique_id)
        if not node:
            node = manifest.get("macros", {}).get(unique_id)
        return node

    @classmethod
    def get_sources(cls, project_path):
        manifest = cls.parse_manifest(project_path)
        if not manifest:
            return []

        sources = manifest.get("sources", {})
        result = []
        for unique_id, source in sources.items():
            result.append({
                "unique_id": unique_id,
                "name": source.get("name"),
                "source_name": source.get("source_name"),
                "schema": source.get("schema"),
                "database": source.get("database"),
                "description": source.get("description", ""),
                "loader": source.get("loader", ""),
                "tags": source.get("tags", []),
                "columns": source.get("columns", {}),
            })
        return result

    @classmethod
    def get_exposures(cls, project_path):
        manifest = cls.parse_manifest(project_path)
        if not manifest:
            return []

        exposures = manifest.get("exposures", {})
        result = []
        for unique_id, exposure in exposures.items():
            result.append({
                "unique_id": unique_id,
                "name": exposure.get("name"),
                "type": exposure.get("type"),
                "owner": exposure.get("owner", {}),
                "description": exposure.get("description", ""),
                "depends_on": exposure.get("depends_on", {}),
                "tags": exposure.get("tags", []),
            })
        return result

    @classmethod
    def get_metrics(cls, project_path):
        manifest = cls.parse_manifest(project_path)
        if not manifest:
            return []

        metrics = manifest.get("metrics", {})
        result = []
        for unique_id, metric in metrics.items():
            result.append({
                "unique_id": unique_id,
                "name": metric.get("name"),
                "label": metric.get("label", ""),
                "description": metric.get("description", ""),
                "type": metric.get("type", ""),
                "filter": metric.get("filter"),
                "depends_on": metric.get("depends_on", {}),
                "tags": metric.get("tags", []),
            })
        return result

    @classmethod
    def get_macros(cls, project_path):
        manifest = cls.parse_manifest(project_path)
        if not manifest:
            return []

        macros = manifest.get("macros", {})
        result = []
        for unique_id, macro in macros.items():
            if macro.get("package_name") == macro.get("root_path", "").split("/")[-1]:
                result.append({
                    "unique_id": unique_id,
                    "name": macro.get("name"),
                    "package_name": macro.get("package_name"),
                    "description": macro.get("description", ""),
                    "macro_sql": macro.get("macro_sql", ""),
                    "path": macro.get("path", ""),
                    "original_file_path": macro.get("original_file_path", ""),
                    "depends_on": macro.get("depends_on", {}),
                })
        return result

    @classmethod
    def get_dag(cls, project_path):
        manifest = cls.parse_manifest(project_path)
        if not manifest:
            return {"nodes": [], "edges": []}

        nodes_list = []
        edges = []
        all_ids = set()

        for unique_id, node in manifest.get("nodes", {}).items():
            all_ids.add(unique_id)
            nodes_list.append({
                "id": unique_id,
                "name": node.get("name"),
                "resource_type": node.get("resource_type"),
                "package_name": node.get("package_name"),
                "tags": node.get("tags", []),
                "schema": node.get("schema"),
            })

        for unique_id, source in manifest.get("sources", {}).items():
            all_ids.add(unique_id)
            nodes_list.append({
                "id": unique_id,
                "name": source.get("name"),
                "resource_type": "source",
                "package_name": source.get("package_name"),
                "tags": source.get("tags", []),
                "schema": source.get("schema"),
            })

        for unique_id, exposure in manifest.get("exposures", {}).items():
            all_ids.add(unique_id)
            nodes_list.append({
                "id": unique_id,
                "name": exposure.get("name"),
                "resource_type": "exposure",
                "package_name": exposure.get("package_name"),
                "tags": exposure.get("tags", []),
                "schema": "",
            })

        for unique_id, node in manifest.get("nodes", {}).items():
            deps = node.get("depends_on", {}).get("nodes", [])
            for dep_id in deps:
                if dep_id in all_ids:
                    edges.append({"source": dep_id, "target": unique_id})

        for unique_id, exposure in manifest.get("exposures", {}).items():
            deps = exposure.get("depends_on", {}).get("nodes", [])
            for dep_id in deps:
                if dep_id in all_ids:
                    edges.append({"source": dep_id, "target": unique_id})

        return {"nodes": nodes_list, "edges": edges}

    @classmethod
    def get_lineage(cls, project_path, node_id, direction="both", depth=3):
        manifest = cls.parse_manifest(project_path)
        if not manifest:
            return {"nodes": [], "edges": []}

        all_nodes = {}
        all_nodes.update(manifest.get("nodes", {}))
        all_nodes.update(manifest.get("sources", {}))
        all_nodes.update(manifest.get("exposures", {}))

        parent_map = manifest.get("parent_map", {})
        child_map = manifest.get("child_map", {})

        collected_ids = {node_id}
        edges = []

        if direction in ("upstream", "both"):
            cls._traverse(node_id, parent_map, collected_ids, edges, depth, "upstream")

        if direction in ("downstream", "both"):
            cls._traverse(node_id, child_map, collected_ids, edges, depth, "downstream")

        nodes_list = []
        for nid in collected_ids:
            node = all_nodes.get(nid)
            if node:
                nodes_list.append({
                    "id": nid,
                    "name": node.get("name"),
                    "resource_type": node.get("resource_type"),
                })

        return {"nodes": nodes_list, "edges": edges}

    @classmethod
    def _traverse(cls, start_id, adjacency_map, collected_ids, edges, depth, direction):
        if depth <= 0:
            return
        neighbors = adjacency_map.get(start_id, [])
        for neighbor_id in neighbors:
            collected_ids.add(neighbor_id)
            if direction == "upstream":
                edges.append({"source": neighbor_id, "target": start_id})
            else:
                edges.append({"source": start_id, "target": neighbor_id})
            cls._traverse(neighbor_id, adjacency_map, collected_ids, edges, depth - 1, direction)

    @classmethod
    def get_catalog(cls, project_path):
        return cls._get_artifact(project_path, "catalog.json")

    @classmethod
    def get_run_results(cls, project_path):
        return cls._get_artifact(project_path, "run_results.json")

    @classmethod
    def get_sources_freshness(cls, project_path):
        return cls._get_artifact(project_path, "sources.json")
