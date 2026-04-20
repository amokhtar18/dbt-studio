import client from './client';

export interface ConnectionConfig {
  db_type: string;
  host: string;
  port?: number;
  database: string;
  username: string;
  password: string;
  schema?: string;
  service_name?: string;
  oracle_mode?: 'thin' | 'thick';
  oracle_client_path?: string;
  source_name?: string;
  tables?: string[];
  options?: Record<string, unknown>;
}

export interface ColumnInfo {
  name: string;
  data_type: string;
  nullable: boolean;
}

export interface GenerateModelPayload extends Omit<ConnectionConfig, 'tables'> {
  source_name: string;
  model_name: string;
  tables: { table: string; alias?: string; columns?: string[]; filter?: string }[];
  join_type?: string;
  join_on?: string;
  materialization?: string;
  subfolder?: string;
}

export const connectionsApi = {
  test: async (projectId: string, config: ConnectionConfig): Promise<{ success: boolean; message: string }> => {
    const { data } = await client.post(`/projects/${projectId}/connections/test`, config);
    return data;
  },

  getSchemas: async (projectId: string, config: ConnectionConfig): Promise<string[]> => {
    const { data } = await client.post(`/projects/${projectId}/connections/schemas`, config);
    return data;
  },

  getTables: async (projectId: string, config: ConnectionConfig): Promise<string[]> => {
    const { data } = await client.post(`/projects/${projectId}/connections/tables`, config);
    return data;
  },

  getColumns: async (projectId: string, config: ConnectionConfig & { table: string }): Promise<ColumnInfo[]> => {
    const { data } = await client.post(`/projects/${projectId}/connections/columns`, config);
    return data;
  },

  previewTable: async (projectId: string, config: ConnectionConfig & { table: string; limit?: number }): Promise<{ columns: string[]; rows: Record<string, unknown>[] }> => {
    const { data } = await client.post(`/projects/${projectId}/connections/preview`, config);
    return data;
  },

  createSource: async (projectId: string, payload: ConnectionConfig & { source_name: string; tables: string[] }): Promise<{ message: string; source_name: string; tables: string[] }> => {
    const { data } = await client.post(`/projects/${projectId}/connections/create-source`, payload);
    return data;
  },

  generateModel: async (projectId: string, payload: GenerateModelPayload): Promise<{ message: string; name: string; path: string; sql: string }> => {
    const { data } = await client.post(`/projects/${projectId}/connections/generate-model`, payload);
    return data;
  },
};
