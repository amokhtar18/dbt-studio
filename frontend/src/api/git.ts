import client from './client';
import { GitStatus, GitCommit } from '@/types';

export const gitApi = {
  getStatus: async (projectId: string): Promise<GitStatus> => {
    const { data } = await client.get(`/projects/${projectId}/git/status`);
    return data;
  },

  stage: async (projectId: string, files: string[]): Promise<void> => {
    await client.post(`/projects/${projectId}/git/stage`, { files });
  },

  unstage: async (projectId: string, files: string[]): Promise<void> => {
    await client.post(`/projects/${projectId}/git/unstage`, { files });
  },

  commit: async (projectId: string, message: string): Promise<GitCommit> => {
    const { data } = await client.post(`/projects/${projectId}/git/commit`, { message });
    return data;
  },

  getDiff: async (projectId: string, filePath: string): Promise<{ original: string; modified: string }> => {
    const { data } = await client.get(`/projects/${projectId}/git/diff`, { params: { path: filePath } });
    return data;
  },

  getBranches: async (projectId: string): Promise<string[]> => {
    const { data } = await client.get(`/projects/${projectId}/git/branches`);
    return data;
  },

  checkout: async (projectId: string, branch: string): Promise<void> => {
    await client.post(`/projects/${projectId}/git/checkout`, { branch });
  },

  createBranch: async (projectId: string, name: string): Promise<void> => {
    await client.post(`/projects/${projectId}/git/branches`, { name });
  },

  pull: async (projectId: string): Promise<void> => {
    await client.post(`/projects/${projectId}/git/pull`);
  },

  push: async (projectId: string): Promise<void> => {
    await client.post(`/projects/${projectId}/git/push`);
  },

  getCommits: async (projectId: string, limit?: number): Promise<GitCommit[]> => {
    const { data } = await client.get(`/projects/${projectId}/git/commits`, { params: { limit } });
    return data;
  },
};
