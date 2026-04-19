import client from './client';
import { Group, Exposure, Metric, SemanticModel, SavedQuery } from '@/types';

export const governanceApi = {
  getGroups: async (projectId: string): Promise<Group[]> => {
    const { data } = await client.get(`/projects/${projectId}/governance/groups`);
    return data;
  },

  createGroup: async (projectId: string, payload: { name: string; owner: { name: string; email?: string } }): Promise<Group> => {
    const { data } = await client.post(`/projects/${projectId}/governance/groups`, payload);
    return data;
  },

  updateGroup: async (projectId: string, groupId: string, payload: Partial<Group>): Promise<Group> => {
    const { data } = await client.put(`/projects/${projectId}/governance/groups/${groupId}`, payload);
    return data;
  },

  deleteGroup: async (projectId: string, groupId: string): Promise<void> => {
    await client.delete(`/projects/${projectId}/governance/groups/${groupId}`);
  },

  getModelAccess: async (projectId: string): Promise<{ model_id: string; name: string; access: string; group?: string }[]> => {
    const { data } = await client.get(`/projects/${projectId}/governance/access`);
    return data;
  },

  updateModelAccess: async (projectId: string, modelId: string, access: string): Promise<void> => {
    await client.put(`/projects/${projectId}/governance/access/${modelId}`, { access });
  },

  getContracts: async (projectId: string): Promise<{ model_id: string; name: string; columns: { name: string; data_type: string; constraints: string[] }[] }[]> => {
    const { data } = await client.get(`/projects/${projectId}/governance/contracts`);
    return data;
  },

  updateContract: async (projectId: string, modelId: string, columns: { name: string; data_type: string; constraints: string[] }[]): Promise<void> => {
    await client.put(`/projects/${projectId}/governance/contracts/${modelId}`, { columns });
  },

  getVersions: async (projectId: string, modelId: string): Promise<{ version: number; defined_in: string; columns: string[] }[]> => {
    const { data } = await client.get(`/projects/${projectId}/governance/versions/${modelId}`);
    return data;
  },

  addVersion: async (projectId: string, modelId: string): Promise<void> => {
    await client.post(`/projects/${projectId}/governance/versions/${modelId}`);
  },

  getExposures: async (projectId: string): Promise<Exposure[]> => {
    const { data } = await client.get(`/projects/${projectId}/exposures`);
    return data;
  },

  createExposure: async (projectId: string, payload: Partial<Exposure>): Promise<Exposure> => {
    const { data } = await client.post(`/projects/${projectId}/exposures`, payload);
    return data;
  },

  getMetrics: async (projectId: string): Promise<Metric[]> => {
    const { data } = await client.get(`/projects/${projectId}/metrics`);
    return data;
  },

  createMetric: async (projectId: string, payload: Partial<Metric>): Promise<Metric> => {
    const { data } = await client.post(`/projects/${projectId}/metrics`, payload);
    return data;
  },

  getSemanticModels: async (projectId: string): Promise<SemanticModel[]> => {
    const { data } = await client.get(`/projects/${projectId}/semantic-models`);
    return data;
  },

  createSemanticModel: async (projectId: string, payload: Partial<SemanticModel>): Promise<SemanticModel> => {
    const { data } = await client.post(`/projects/${projectId}/semantic-models`, payload);
    return data;
  },

  getSavedQueries: async (projectId: string): Promise<SavedQuery[]> => {
    const { data } = await client.get(`/projects/${projectId}/saved-queries`);
    return data;
  },

  createSavedQuery: async (projectId: string, payload: Partial<SavedQuery>): Promise<SavedQuery> => {
    const { data } = await client.post(`/projects/${projectId}/saved-queries`, payload);
    return data;
  },
};
