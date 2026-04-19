import client from './client';
import { DagData } from '@/types';

export const explorerApi = {
  getDag: async (projectId: string, filters?: { resource_type?: string[]; tags?: string[]; materialization?: string[]; package_name?: string }): Promise<DagData> => {
    const { data } = await client.get(`/projects/${projectId}/dag`, { params: filters });
    return data;
  },

  getNodeDetail: async (projectId: string, nodeId: string): Promise<Record<string, unknown>> => {
    const { data } = await client.get(`/projects/${projectId}/dag/nodes/${nodeId}`);
    return data;
  },

  search: async (projectId: string, query: string): Promise<{ id: string; label: string; resource_type: string }[]> => {
    const { data } = await client.get(`/projects/${projectId}/dag/search`, { params: { q: query } });
    return data;
  },
};
