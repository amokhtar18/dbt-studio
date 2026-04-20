import client from './client';
import { Run } from '@/types';

export const runsApi = {
  list: async (projectId: string): Promise<Run[]> => {
    const { data } = await client.get(`/projects/${projectId}/runs`);
    return data.runs ?? data;
  },

  get: async (projectId: string, runId: string): Promise<Run> => {
    const { data } = await client.get(`/projects/${projectId}/runs/${runId}`);
    return data;
  },

  execute: async (projectId: string, payload: { command: string; selector?: string; flags?: Record<string, unknown> }): Promise<Run> => {
    const { data } = await client.post(`/projects/${projectId}/runs`, payload);
    return data;
  },

  cancel: async (projectId: string, runId: string): Promise<void> => {
    await client.post(`/projects/${projectId}/runs/${runId}/cancel`);
  },

  retry: async (projectId: string, runId: string): Promise<Run> => {
    const { data } = await client.post(`/projects/${projectId}/runs/${runId}/retry`);
    return data;
  },

  getLogs: async (projectId: string, runId: string): Promise<string[]> => {
    const { data } = await client.get(`/projects/${projectId}/runs/${runId}/logs`);
    return data.logs;
  },

  getArtifact: async (projectId: string, runId: string, artifact: string): Promise<Blob> => {
    const { data } = await client.get(`/projects/${projectId}/runs/${runId}/artifacts/${artifact}`, {
      responseType: 'blob',
    });
    return data;
  },
};
