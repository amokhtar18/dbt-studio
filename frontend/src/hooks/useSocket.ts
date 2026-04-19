import { useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

interface UseSocketOptions {
  onLog?: (log: string) => void;
  onRunComplete?: (data: { run_id: string; status: string }) => void;
  onRunError?: (data: { run_id: string; error: string }) => void;
}

export function useSocket(options: UseSocketOptions = {}) {
  const socketRef = useRef<Socket | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const socket = io('/', {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Socket connected');
    });

    socket.on('run:log', (data: { run_id: string; log: string }) => {
      optionsRef.current.onLog?.(data.log);
    });

    socket.on('run:complete', (data: { run_id: string; status: string }) => {
      optionsRef.current.onRunComplete?.(data);
    });

    socket.on('run:error', (data: { run_id: string; error: string }) => {
      optionsRef.current.onRunError?.(data);
    });

    socket.on('disconnect', () => {
      console.log('Socket disconnected');
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const joinRun = useCallback((runId: string) => {
    socketRef.current?.emit('join:run', { run_id: runId });
  }, []);

  const leaveRun = useCallback((runId: string) => {
    socketRef.current?.emit('leave:run', { run_id: runId });
  }, []);

  return { socket: socketRef.current, joinRun, leaveRun };
}
