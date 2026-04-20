import client from './client';
import { Test } from '@/types';

export const testsApi = {
  list: async (projectId: string): Promise<Test[]> => {
    const { data } = await client.get(`/projects/${projectId}/tests`);
    return data;
  },

  get: async (projectId: string, testId: string): Promise<Test> => {
    const { data } = await client.get(`/projects/${projectId}/tests/${testId}`);
    return data;
  },

  createGeneric: async (projectId: string, payload: { model: string; column?: string; test_type: string; config?: Record<string, unknown> }): Promise<Test> => {
    const { data } = await client.post(`/projects/${projectId}/tests/generic`, payload);
    return data;
  },

  createSingular: async (projectId: string, payload: { name: string; sql: string }): Promise<Test> => {
    const { data } = await client.post(`/projects/${projectId}/tests/singular`, payload);
    return data;
  },

  createUnit: async (projectId: string, payload: { name: string; model: string; given: Record<string, unknown>[]; expect: Record<string, unknown> }): Promise<Test> => {
    const { data } = await client.post(`/projects/${projectId}/tests/unit`, payload);
    return data;
  },

  update: async (projectId: string, testId: string, payload: Partial<Test>): Promise<Test> => {
    const { data } = await client.put(`/projects/${projectId}/tests/${testId}`, payload);
    return data;
  },

  delete: async (projectId: string, testId: string): Promise<void> => {
    await client.delete(`/projects/${projectId}/tests/${testId}`);
  },

  run: async (projectId: string, selector?: string): Promise<{ run_id: string }> => {
    const { data } = await client.post(`/projects/${projectId}/tests/run`, { selector });
    return data;
  },
};
