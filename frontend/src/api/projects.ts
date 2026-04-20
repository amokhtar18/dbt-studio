import client from './client';
import { Project } from '@/types';

export const projectsApi = {
  list: async (): Promise<Project[]> => {
    const { data } = await client.get('/projects');
    return data;
  },

  get: async (id: string): Promise<Project> => {
    const { data } = await client.get(`/projects/${id}`);
    return data;
  },

  create: async (payload: { name: string; path: string; adapter: string; connection?: Record<string, unknown> }): Promise<Project> => {
    const { data } = await client.post('/projects', payload);
    return data;
  },

  update: async (id: string, payload: Partial<Project>): Promise<Project> => {
    const { data } = await client.put(`/projects/${id}`, payload);
    return data;
  },

  delete: async (id: string): Promise<void> => {
    await client.delete(`/projects/${id}`);
  },

  getStats: async (id: string): Promise<{ model_count: number; test_count: number; source_count: number; last_run_status?: string; last_run_at?: string }> => {
    const { data } = await client.get(`/projects/${id}/stats`);
    return data;
  },

  importExisting: async (payload: { path: string }): Promise<Project> => {
    const { data } = await client.post('/projects/import', payload);
    return data;
  },

  browse: async (): Promise<{ name: string; path: string; is_dbt_project: boolean; registered: boolean }[]> => {
    const { data } = await client.get('/projects/browse');
    return data;
  },

  getFiles: async (id: string, subdir?: string): Promise<{ name: string; path: string; is_dir: boolean; size?: number }[]> => {
    const params = subdir ? { subdir } : {};
    const { data } = await client.get(`/projects/${id}/files`, { params });
    return data;
  },

  getFileContent: async (id: string, filePath: string): Promise<{ path: string; content: string }> => {
    const { data } = await client.get(`/projects/${id}/files/${filePath}`);
    return data;
  },

  saveFileContent: async (id: string, filePath: string, content: string): Promise<void> => {
    await client.put(`/projects/${id}/files/${filePath}`, { content });
  },

  deleteFile: async (id: string, filePath: string): Promise<void> => {
    await client.delete(`/projects/${id}/files/${filePath}`);
  },
};
