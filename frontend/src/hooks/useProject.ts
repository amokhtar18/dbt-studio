import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { useEffect } from 'react';
import { projectsApi } from '@/api/projects';
import { useAppStore } from '@/store';

export function useProject() {
  const { id } = useParams<{ id: string }>();
  const { currentProject, setCurrentProject } = useAppStore();

  const { data: project, isLoading, error } = useQuery({
    queryKey: ['project', id],
    queryFn: () => projectsApi.get(id!),
    enabled: !!id,
  });

  const { data: stats } = useQuery({
    queryKey: ['project-stats', id],
    queryFn: () => projectsApi.getStats(id!),
    enabled: !!id,
  });

  useEffect(() => {
    if (project && (!currentProject || currentProject.id !== project.id)) {
      setCurrentProject({ id: project.id, name: project.name, path: project.path });
    }
  }, [project, currentProject, setCurrentProject]);

  return {
    project,
    stats,
    isLoading,
    error,
    projectId: id || currentProject?.id || '',
  };
}
