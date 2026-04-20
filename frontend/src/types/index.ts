export interface Project {
  id: string;
  name: string;
  path: string;
  adapter: string;
  created_at: string;
  updated_at: string;
  last_run_status?: string;
  last_run_at?: string;
  model_count?: number;
  test_count?: number;
  source_count?: number;
}

export interface Model {
  id: string;
  name: string;
  unique_id: string;
  path: string;
  schema: string;
  database: string;
  materialization: string;
  description: string;
  tags: string[];
  columns: Column[];
  depends_on: string[];
  raw_sql: string;
  compiled_sql?: string;
}

export interface Column {
  name: string;
  description: string;
  data_type?: string;
  constraints?: ColumnConstraint[];
  tests?: string[];
}

export interface ColumnConstraint {
  type: string;
  expression?: string;
}

export interface Test {
  id: string;
  name: string;
  unique_id: string;
  type: 'generic' | 'singular' | 'unit';
  model?: string;
  column?: string;
  test_type?: string;
  severity: string;
  status?: string;
  path?: string;
  raw_sql?: string;
  config?: Record<string, unknown>;
}

export interface Source {
  id: string;
  name: string;
  unique_id: string;
  source_name: string;
  database: string;
  schema: string;
  tables: SourceTable[];
  freshness?: FreshnessConfig;
  description: string;
}

export interface SourceTable {
  name: string;
  description: string;
  columns: Column[];
  freshness?: FreshnessConfig;
  loaded_at_field?: string;
}

export interface FreshnessConfig {
  warn_after?: { count: number; period: string };
  error_after?: { count: number; period: string };
}

export interface Seed {
  id: string;
  name: string;
  unique_id: string;
  path: string;
  content: string;
  config?: Record<string, unknown>;
}

export interface Snapshot {
  id: string;
  name: string;
  unique_id: string;
  path: string;
  raw_sql: string;
  strategy: string;
  unique_key: string;
  updated_at?: string;
  check_cols?: string[];
  config?: Record<string, unknown>;
}

export interface Macro {
  id: string;
  name: string;
  unique_id: string;
  path: string;
  package_name: string;
  raw_sql: string;
  description: string;
  arguments: MacroArgument[];
}

export interface MacroArgument {
  name: string;
  type?: string;
  description?: string;
}

export interface Run {
  id: string;
  project_id: string;
  command: string;
  status: 'pending' | 'running' | 'success' | 'error' | 'cancelled';
  started_at?: string;
  completed_at?: string;
  duration?: number;
  logs: string[];
  results?: RunResult[];
  artifacts?: string[];
}

export interface RunResult {
  unique_id: string;
  status: string;
  execution_time: number;
  message?: string;
}

export interface DagNode {
  id: string;
  label: string;
  resource_type: string;
  package_name: string;
  tags: string[];
  materialization?: string;
  status?: string;
}

export interface DagEdge {
  source: string;
  target: string;
}

export interface DagData {
  nodes: DagNode[];
  edges: DagEdge[];
}

export interface GitStatus {
  branch: string;
  modified: string[];
  staged: string[];
  untracked: string[];
  ahead: number;
  behind: number;
}

export interface GitCommit {
  sha: string;
  message: string;
  author: string;
  date: string;
}

export interface Exposure {
  id: string;
  name: string;
  unique_id: string;
  type: 'dashboard' | 'notebook' | 'analysis' | 'ml' | 'application';
  maturity: 'high' | 'medium' | 'low';
  url?: string;
  description: string;
  owner: { name: string; email?: string };
  depends_on: string[];
}

export interface Metric {
  id: string;
  name: string;
  unique_id: string;
  type: 'simple' | 'ratio' | 'cumulative' | 'derived';
  label: string;
  description: string;
  expression?: string;
  config?: Record<string, unknown>;
}

export interface SemanticModel {
  id: string;
  name: string;
  unique_id: string;
  model: string;
  entities: Entity[];
  dimensions: Dimension[];
  measures: Measure[];
}

export interface Entity {
  name: string;
  type: 'primary' | 'unique' | 'foreign' | 'natural';
  expr?: string;
}

export interface Dimension {
  name: string;
  type: 'categorical' | 'time';
  expr?: string;
  type_params?: Record<string, unknown>;
}

export interface Measure {
  name: string;
  agg: string;
  expr?: string;
  description?: string;
}

export interface SavedQuery {
  id: string;
  name: string;
  description: string;
  metrics: string[];
  group_by: string[];
  where?: string[];
}

export interface Group {
  id: string;
  name: string;
  owner: { name: string; email?: string };
}

export interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: FileNode[];
}

export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  row_count: number;
  execution_time: number;
}

export interface Settings {
  dbt_version: string;
  default_threads: number;
  theme: 'light' | 'dark';
  installed_adapters: string[];
}
