import client from './client';
import { Model, FileNode, Column } from '@/types';

export const modelsApi = {
  list: async (projectId: string): Promise<Model[]> => {
    const { data } = await client.get(`/projects/${projectId}/models`);
    return data;
  },

  get: async (projectId: string, modelId: string): Promise<Model> => {
    const { data } = await client.get(`/projects/${projectId}/models/${modelId}`);
    return data;
  },

  getFileTree: async (projectId: string): Promise<FileNode[]> => {
    const { data } = await client.get(`/projects/${projectId}/models/tree`);
    return data;
  },

  getSql: async (projectId: string, modelId: string): Promise<string> => {
    const { data } = await client.get(`/projects/${projectId}/models/${modelId}/sql`);
    return data.sql;
  },

  updateSql: async (projectId: string, modelId: string, sql: string): Promise<void> => {
    await client.put(`/projects/${projectId}/models/${modelId}/sql`, { sql });
  },

  getSchema: async (projectId: string, modelId: string): Promise<string> => {
    const { data } = await client.get(`/projects/${projectId}/models/${modelId}/schema`);
    return data.yaml;
  },

  updateSchema: async (projectId: string, modelId: string, yaml: string): Promise<void> => {
    await client.put(`/projects/${projectId}/models/${modelId}/schema`, { yaml });
  },

  updateConfig: async (projectId: string, modelId: string, config: Record<string, unknown>): Promise<void> => {
    await client.put(`/projects/${projectId}/models/${modelId}/config`, config);
  },

  getColumns: async (projectId: string, modelId: string): Promise<Column[]> => {
    const { data } = await client.get(`/projects/${projectId}/models/${modelId}/columns`);
    return data;
  },

  preview: async (projectId: string, modelId: string): Promise<{ columns: string[]; rows: Record<string, unknown>[] }> => {
    const { data } = await client.post(`/projects/${projectId}/models/${modelId}/preview`);
    return data;
  },

  compile: async (projectId: string, modelId: string): Promise<string> => {
    const { data } = await client.post(`/projects/${projectId}/models/${modelId}/compile`);
    return data.compiled_sql;
  },

  create: async (projectId: string, payload: { name: string; sql: string; path?: string }): Promise<Model> => {
    const { data } = await client.post(`/projects/${projectId}/models`, payload);
    return data;
  },

  delete: async (projectId: string, modelId: string): Promise<void> => {
    await client.delete(`/projects/${projectId}/models/${modelId}`);
  },

  getLineage: async (projectId: string, modelId: string): Promise<{ nodes: { id: string; label: string; resource_type: string }[]; edges: { source: string; target: string }[] }> => {
    const { data } = await client.get(`/projects/${projectId}/models/${modelId}/lineage`);
    return data;
  },
};
