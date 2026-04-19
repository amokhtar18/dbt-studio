import client from './client';
import { Snapshot } from '@/types';

export const snapshotsApi = {
  list: async (projectId: string): Promise<Snapshot[]> => {
    const { data } = await client.get(`/projects/${projectId}/snapshots`);
    return data;
  },

  get: async (projectId: string, snapshotId: string): Promise<Snapshot> => {
    const { data } = await client.get(`/projects/${projectId}/snapshots/${snapshotId}`);
    return data;
  },

  create: async (projectId: string, payload: { name: string; raw_sql: string; strategy: string; unique_key: string; updated_at?: string; check_cols?: string[] }): Promise<Snapshot> => {
    const { data } = await client.post(`/projects/${projectId}/snapshots`, payload);
    return data;
  },

  update: async (projectId: string, snapshotId: string, payload: Partial<Snapshot>): Promise<Snapshot> => {
    const { data } = await client.put(`/projects/${projectId}/snapshots/${snapshotId}`, payload);
    return data;
  },

  delete: async (projectId: string, snapshotId: string): Promise<void> => {
    await client.delete(`/projects/${projectId}/snapshots/${snapshotId}`);
  },

  run: async (projectId: string, selector?: string): Promise<{ run_id: string }> => {
    const { data } = await client.post(`/projects/${projectId}/snapshots/run`, { selector });
    return data;
  },
};
