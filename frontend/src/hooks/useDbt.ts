import { useState, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { runsApi } from '@/api/runs';
import { useAppStore } from '@/store';
import { useSocket } from './useSocket';
import toast from 'react-hot-toast';

interface UseDbtOptions {
  projectId: string;
}

export function useDbt({ projectId }: UseDbtOptions) {
  const [logs, setLogs] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const { setActiveRun } = useAppStore();
  const queryClient = useQueryClient();

  const { joinRun, leaveRun } = useSocket({
    onLog: (log) => {
      setLogs((prev) => [...prev, log]);
    },
    onRunComplete: (data) => {
      setIsRunning(false);
      setActiveRun(null);
      leaveRun(data.run_id);
      queryClient.invalidateQueries({ queryKey: ['runs', projectId] });
      if (data.status === 'success') {
        toast.success('Run completed successfully');
      } else {
        toast.error('Run failed');
      }
    },
    onRunError: (data) => {
      setIsRunning(false);
      setActiveRun(null);
      leaveRun(data.run_id);
      toast.error(`Run error: ${data.error}`);
    },
  });

  const executeMutation = useMutation({
    mutationFn: (payload: { command: string; selector?: string; flags?: Record<string, unknown> }) =>
      runsApi.execute(projectId, payload),
    onSuccess: (run) => {
      setIsRunning(true);
      setLogs([]);
      setActiveRun({ id: run.id, command: run.command, status: 'running', startedAt: run.started_at || new Date().toISOString() });
      joinRun(run.id);
      toast.success('Run started');
    },
    onError: (error: Error) => {
      toast.error(`Failed to start run: ${error.message}`);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (runId: string) => runsApi.cancel(projectId, runId),
    onSuccess: () => {
      setIsRunning(false);
      setActiveRun(null);
      toast.success('Run cancelled');
    },
  });

  const execute = useCallback(
    (command: string, selector?: string, flags?: Record<string, unknown>) => {
      executeMutation.mutate({ command, selector, flags });
    },
    [executeMutation]
  );

  const cancel = useCallback(
    (runId: string) => {
      cancelMutation.mutate(runId);
    },
    [cancelMutation]
  );

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  return {
    execute,
    cancel,
    clearLogs,
    logs,
    isRunning,
    isStarting: executeMutation.isPending,
  };
}
