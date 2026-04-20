import client from './client';
import { Macro } from '@/types';

export const macrosApi = {
  list: async (projectId: string): Promise<Macro[]> => {
    const { data } = await client.get(`/projects/${projectId}/macros`);
    return data;
  },

  get: async (projectId: string, macroId: string): Promise<Macro> => {
    const { data } = await client.get(`/projects/${projectId}/macros/${macroId}`);
    return data;
  },

  update: async (projectId: string, macroId: string, payload: { raw_sql: string }): Promise<Macro> => {
    const { data } = await client.put(`/projects/${projectId}/macros/${macroId}`, payload);
    return data;
  },

  runOperation: async (projectId: string, payload: { macro: string; args?: Record<string, unknown> }): Promise<{ run_id: string }> => {
    const { data } = await client.post(`/projects/${projectId}/macros/run-operation`, payload);
    return data;
  },
};
