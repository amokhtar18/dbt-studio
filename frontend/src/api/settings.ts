import client from './client';
import { Settings, QueryResult } from '@/types';

export const settingsApi = {
  get: async (): Promise<Settings> => {
    const { data } = await client.get('/settings');
    return data;
  },

  update: async (payload: Partial<Settings>): Promise<Settings> => {
    const { data } = await client.put('/settings', payload);
    return data;
  },

  getAdapters: async (): Promise<string[]> => {
    const { data } = await client.get('/settings/adapters');
    return data;
  },

  installAdapter: async (adapter: string): Promise<void> => {
    await client.post('/settings/adapters/install', { adapter });
  },

  executeQuery: async (projectId: string, sql: string): Promise<QueryResult> => {
    const { data } = await client.post(`/projects/${projectId}/query`, { sql });
    return data;
  },
};
