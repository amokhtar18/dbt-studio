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
};
