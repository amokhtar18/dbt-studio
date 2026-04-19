import client from './client';
import { Source } from '@/types';

export const sourcesApi = {
  list: async (projectId: string): Promise<Source[]> => {
    const { data } = await client.get(`/projects/${projectId}/sources`);
    return data;
  },

  get: async (projectId: string, sourceId: string): Promise<Source> => {
    const { data } = await client.get(`/projects/${projectId}/sources/${sourceId}`);
    return data;
  },

  create: async (projectId: string, payload: { name: string; database: string; schema: string; tables: { name: string }[] }): Promise<Source> => {
    const { data } = await client.post(`/projects/${projectId}/sources`, payload);
    return data;
  },

  update: async (projectId: string, sourceId: string, payload: Partial<Source>): Promise<Source> => {
    const { data } = await client.put(`/projects/${projectId}/sources/${sourceId}`, payload);
    return data;
  },

  delete: async (projectId: string, sourceId: string): Promise<void> => {
    await client.delete(`/projects/${projectId}/sources/${sourceId}`);
  },

  checkFreshness: async (projectId: string, sourceId?: string): Promise<{ run_id: string }> => {
    const { data } = await client.post(`/projects/${projectId}/sources/freshness`, { source_id: sourceId });
    return data;
  },
};
