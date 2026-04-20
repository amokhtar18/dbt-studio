import client from './client';
import { Seed } from '@/types';

export const seedsApi = {
  list: async (projectId: string): Promise<Seed[]> => {
    const { data } = await client.get(`/projects/${projectId}/seeds`);
    return data;
  },

  get: async (projectId: string, seedId: string): Promise<Seed> => {
    const { data } = await client.get(`/projects/${projectId}/seeds/${seedId}`);
    return data;
  },

  create: async (projectId: string, payload: { name: string; content: string }): Promise<Seed> => {
    const { data } = await client.post(`/projects/${projectId}/seeds`, payload);
    return data;
  },

  update: async (projectId: string, seedId: string, payload: { content: string; config?: Record<string, unknown> }): Promise<Seed> => {
    const { data } = await client.put(`/projects/${projectId}/seeds/${seedId}`, payload);
    return data;
  },

  delete: async (projectId: string, seedId: string): Promise<void> => {
    await client.delete(`/projects/${projectId}/seeds/${seedId}`);
  },

  upload: async (projectId: string, file: File): Promise<Seed> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await client.post(`/projects/${projectId}/seeds/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  run: async (projectId: string, selector?: string): Promise<{ run_id: string }> => {
    const { data } = await client.post(`/projects/${projectId}/seeds/run`, { selector });
    return data;
  },
};
