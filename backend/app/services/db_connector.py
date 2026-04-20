"""
Database connector service for querying source databases.
Supports Oracle (thin/thick), ClickHouse, SQL Server, and PostgreSQL.
"""

import importlib
import os


def _import_optional(module_name):
    try:
        return importlib.import_module(module_name)
    except ImportError:
        return None


class DatabaseConnector:
    SUPPORTED_TYPES = ["oracle", "clickhouse", "sqlserver", "postgres"]

    def __init__(self, config: dict):
        self.db_type = config.get("db_type", "")
        self.host = config.get("host", "localhost")
        self.port = config.get("port")
        self.database = config.get("database", "")
        self.username = config.get("username", "")
        self.password = config.get("password", "")
        self.schema = config.get("schema", "")
        # Oracle-specific
        self.service_name = config.get("service_name", "")
        self.oracle_mode = config.get("oracle_mode", "thin")  # thin or thick
        self.oracle_client_path = config.get("oracle_client_path", "")
        # Extra options
        self.options = config.get("options", {})
        self._conn = None

    def _default_port(self):
        defaults = {
            "oracle": 1521,
            "clickhouse": 9000,
            "sqlserver": 1433,
            "postgres": 5432,
        }
        return defaults.get(self.db_type, 0)

    def connect(self):
        port = self.port or self._default_port()

        if self.db_type == "oracle":
            oracledb = _import_optional("oracledb")
            if oracledb is None:
                raise ImportError("oracledb package is not installed")
            if self.oracle_mode == "thick":
                client_path = self.oracle_client_path or os.environ.get(
                    "ORACLE_CLIENT_PATH", None
                )
                try:
                    oracledb.init_oracle_client(lib_dir=client_path)
                except Exception:
                    pass  # already initialized
            dsn = oracledb.makedsn(
                self.host, port, service_name=self.service_name or self.database
            )
            self._conn = oracledb.connect(
                user=self.username, password=self.password, dsn=dsn
            )

        elif self.db_type == "clickhouse":
            ch = _import_optional("clickhouse_connect")
            if ch is None:
                raise ImportError("clickhouse-connect package is not installed")
            self._conn = ch.get_client(
                host=self.host,
                port=port,
                username=self.username,
                password=self.password,
                database=self.database or "default",
                **self.options,
            )

        elif self.db_type == "sqlserver":
            pymssql = _import_optional("pymssql")
            if pymssql is None:
                raise ImportError("pymssql package is not installed")
            self._conn = pymssql.connect(
                server=self.host,
                port=str(port),
                user=self.username,
                password=self.password,
                database=self.database,
            )

        elif self.db_type == "postgres":
            psycopg2 = _import_optional("psycopg2")
            if psycopg2 is None:
                raise ImportError("psycopg2 package is not installed")
            self._conn = psycopg2.connect(
                host=self.host,
                port=port,
                user=self.username,
                password=self.password,
                dbname=self.database,
            )

        else:
            raise ValueError(f"Unsupported database type: {self.db_type}")

        return self

    def close(self):
        if self._conn:
            try:
                self._conn.close()
            except Exception:
                pass
            self._conn = None

    def test_connection(self):
        """Test database connectivity. Returns True or raises."""
        try:
            self.connect()
            if self.db_type == "clickhouse":
                self._conn.query("SELECT 1")
            else:
                cur = self._conn.cursor()
                cur.execute("SELECT 1")
                cur.fetchone()
                cur.close()
            return True
        finally:
            self.close()

    def get_schemas(self):
        """List schemas/databases available."""
        self.connect()
        try:
            if self.db_type == "oracle":
                cur = self._conn.cursor()
                cur.execute(
                    "SELECT username FROM all_users ORDER BY username"
                )
                return [row[0] for row in cur.fetchall()]

            elif self.db_type == "clickhouse":
                result = self._conn.query("SHOW DATABASES")
                return [row[0] for row in result.result_rows]

            elif self.db_type == "sqlserver":
                cur = self._conn.cursor()
                cur.execute(
                    "SELECT schema_name FROM information_schema.schemata ORDER BY schema_name"
                )
                return [row[0] for row in cur.fetchall()]

            elif self.db_type == "postgres":
                cur = self._conn.cursor()
                cur.execute(
                    "SELECT schema_name FROM information_schema.schemata "
                    "WHERE schema_name NOT IN ('pg_catalog', 'information_schema', 'pg_toast') "
                    "ORDER BY schema_name"
                )
                rows = cur.fetchall()
                cur.close()
                return [row[0] for row in rows]

            return []
        finally:
            self.close()

    def get_tables(self, schema=None):
        """List tables in a schema."""
        schema = schema or self.schema
        self.connect()
        try:
            if self.db_type == "oracle":
                cur = self._conn.cursor()
                if schema:
                    cur.execute(
                        "SELECT table_name FROM all_tables WHERE owner = :owner ORDER BY table_name",
                        {"owner": schema.upper()},
                    )
                else:
                    cur.execute(
                        "SELECT table_name FROM user_tables ORDER BY table_name"
                    )
                return [row[0] for row in cur.fetchall()]

            elif self.db_type == "clickhouse":
                db = schema or self.database or "default"
                result = self._conn.query(f"SHOW TABLES FROM `{db}`")
                return [row[0] for row in result.result_rows]

            elif self.db_type == "sqlserver":
                cur = self._conn.cursor()
                schema = schema or "dbo"
                cur.execute(
                    "SELECT table_name FROM information_schema.tables "
                    "WHERE table_schema = %s AND table_type = 'BASE TABLE' "
                    "ORDER BY table_name",
                    (schema,),
                )
                return [row[0] for row in cur.fetchall()]

            elif self.db_type == "postgres":
                cur = self._conn.cursor()
                schema = schema or "public"
                cur.execute(
                    "SELECT table_name FROM information_schema.tables "
                    "WHERE table_schema = %s AND table_type = 'BASE TABLE' "
                    "ORDER BY table_name",
                    (schema,),
                )
                rows = cur.fetchall()
                cur.close()
                return [row[0] for row in rows]

            return []
        finally:
            self.close()

    def get_columns(self, table, schema=None):
        """Get column info for a table."""
        schema = schema or self.schema
        self.connect()
        try:
            if self.db_type == "oracle":
                cur = self._conn.cursor()
                if schema:
                    cur.execute(
                        "SELECT column_name, data_type, nullable, data_length, data_precision, data_scale "
                        "FROM all_tab_columns WHERE owner = :owner AND table_name = :tbl "
                        "ORDER BY column_id",
                        {"owner": schema.upper(), "tbl": table.upper()},
                    )
                else:
                    cur.execute(
                        "SELECT column_name, data_type, nullable, data_length, data_precision, data_scale "
                        "FROM user_tab_columns WHERE table_name = :tbl "
                        "ORDER BY column_id",
                        {"tbl": table.upper()},
                    )
                columns = []
                for row in cur.fetchall():
                    dtype = row[1]
                    if row[4] is not None:  # precision
                        dtype += f"({row[4]}"
                        if row[5] is not None and row[5] > 0:
                            dtype += f",{row[5]}"
                        dtype += ")"
                    elif row[3] and row[1] in ("VARCHAR2", "CHAR", "NVARCHAR2"):
                        dtype += f"({row[3]})"
                    columns.append({
                        "name": row[0],
                        "data_type": dtype,
                        "nullable": row[2] == "Y",
                    })
                return columns

            elif self.db_type == "clickhouse":
                db = schema or self.database or "default"
                result = self._conn.query(
                    f"DESCRIBE TABLE `{db}`.`{table}`"
                )
                columns = []
                for row in result.result_rows:
                    columns.append({
                        "name": row[0],
                        "data_type": row[1],
                        "nullable": "Nullable" in row[1],
                    })
                return columns

            elif self.db_type == "sqlserver":
                cur = self._conn.cursor()
                schema = schema or "dbo"
                cur.execute(
                    "SELECT column_name, data_type, is_nullable, "
                    "character_maximum_length, numeric_precision, numeric_scale "
                    "FROM information_schema.columns "
                    "WHERE table_schema = %s AND table_name = %s "
                    "ORDER BY ordinal_position",
                    (schema, table),
                )
                columns = []
                for row in cur.fetchall():
                    dtype = row[1]
                    if row[3]:
                        dtype += f"({row[3]})"
                    elif row[4] is not None:
                        dtype += f"({row[4]}"
                        if row[5] is not None and row[5] > 0:
                            dtype += f",{row[5]}"
                        dtype += ")"
                    columns.append({
                        "name": row[0],
                        "data_type": dtype,
                        "nullable": row[2] == "YES",
                    })
                return columns

            elif self.db_type == "postgres":
                cur = self._conn.cursor()
                schema = schema or "public"
                cur.execute(
                    "SELECT column_name, data_type, is_nullable, "
                    "character_maximum_length, numeric_precision, numeric_scale "
                    "FROM information_schema.columns "
                    "WHERE table_schema = %s AND table_name = %s "
                    "ORDER BY ordinal_position",
                    (schema, table),
                )
                columns = []
                for row in cur.fetchall():
                    dtype = row[1]
                    if row[3]:
                        dtype += f"({row[3]})"
                    elif row[4] is not None:
                        dtype += f"({row[4]}"
                        if row[5] is not None and row[5] > 0:
                            dtype += f",{row[5]}"
                        dtype += ")"
                    columns.append({
                        "name": row[0],
                        "data_type": dtype,
                        "nullable": row[2] == "YES",
                    })
                cur.close()
                return columns

            return []
        finally:
            self.close()

    def preview_table(self, table, schema=None, limit=100):
        """Fetch sample rows from a table."""
        schema = schema or self.schema
        self.connect()
        try:
            if self.db_type == "oracle":
                qualified = f'"{schema}"."{table}"' if schema else f'"{table}"'
                cur = self._conn.cursor()
                cur.execute(f"SELECT * FROM {qualified} WHERE ROWNUM <= :lim", {"lim": limit})
                cols = [d[0] for d in cur.description]
                rows = [dict(zip(cols, row)) for row in cur.fetchall()]
                return {"columns": cols, "rows": rows}

            elif self.db_type == "clickhouse":
                db = schema or self.database or "default"
                result = self._conn.query(
                    f"SELECT * FROM `{db}`.`{table}` LIMIT {int(limit)}"
                )
                cols = result.column_names
                rows = [dict(zip(cols, row)) for row in result.result_rows]
                return {"columns": cols, "rows": rows}

            elif self.db_type == "sqlserver":
                qualified = f"[{schema or 'dbo'}].[{table}]"
                cur = self._conn.cursor()
                cur.execute(f"SELECT TOP {int(limit)} * FROM {qualified}")
                cols = [d[0] for d in cur.description]
                rows = [dict(zip(cols, row)) for row in cur.fetchall()]
                return {"columns": cols, "rows": rows}

            elif self.db_type == "postgres":
                qualified = f'"{schema or "public"}"."{table}"'
                cur = self._conn.cursor()
                cur.execute(f"SELECT * FROM {qualified} LIMIT %s", (int(limit),))
                cols = [d[0] for d in cur.description]
                rows = [dict(zip(cols, row)) for row in cur.fetchall()]
                cur.close()
                return {"columns": cols, "rows": rows}

            return {"columns": [], "rows": []}
        finally:
            self.close()
