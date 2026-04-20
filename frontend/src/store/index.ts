import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface Notification {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  timestamp: number;
}

interface ActiveRun {
  id: string;
  command: string;
  status: 'running' | 'pending';
  startedAt: string;
}

interface AppState {
  currentProject: { id: string; name: string; path: string } | null;
  sidebarOpen: boolean;
  theme: 'light' | 'dark';
  activeRun: ActiveRun | null;
  notifications: Notification[];

  setCurrentProject: (project: { id: string; name: string; path: string } | null) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setActiveRun: (run: ActiveRun | null) => void;
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp'>) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      currentProject: null,
      sidebarOpen: true,
      theme: 'light',
      activeRun: null,
      notifications: [],

      setCurrentProject: (project) => set({ currentProject: project }),

      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      setTheme: (theme) => set({ theme }),

      toggleTheme: () =>
        set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' })),

      setActiveRun: (run) => set({ activeRun: run }),

      addNotification: (notification) =>
        set((state) => ({
          notifications: [
            ...state.notifications,
            {
              ...notification,
              id: crypto.randomUUID(),
              timestamp: Date.now(),
            },
          ],
        })),

      removeNotification: (id) =>
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
        })),

      clearNotifications: () => set({ notifications: [] }),
    }),
    {
      name: 'dbt-studio-store',
      partialize: (state) => ({
        currentProject: state.currentProject,
        sidebarOpen: state.sidebarOpen,
        theme: state.theme,
      }),
    }
  )
);
