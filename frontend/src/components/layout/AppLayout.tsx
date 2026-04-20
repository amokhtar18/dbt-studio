import React from 'react';
import { Box } from '@mui/material';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { useAppStore } from '@/store';
import StatusBadge from '@/components/shared/StatusBadge';

const SIDEBAR_WIDTH = 240;
const SIDEBAR_COLLAPSED_WIDTH = 64;

const AppLayout: React.FC = () => {
  const { sidebarOpen, activeRun } = useAppStore();
  const drawerWidth = sidebarOpen ? SIDEBAR_WIDTH : SIDEBAR_COLLAPSED_WIDTH;

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <Box sx={{ flexGrow: 1, ml: `${drawerWidth}px`, transition: 'margin 225ms cubic-bezier(0.4, 0, 0.6, 1)', display: 'flex', flexDirection: 'column' }}>
        <TopBar />
        <Box component="main" sx={{ flexGrow: 1, p: 3, overflow: 'auto' }}>
          <Outlet />
        </Box>
        {activeRun && (
          <Box sx={{ px: 2, py: 1, borderTop: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', gap: 2, bgcolor: 'background.paper' }}>
            <StatusBadge status={activeRun.status} />
            <Box sx={{ fontFamily: 'monospace', fontSize: '13px' }}>{activeRun.command}</Box>
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default AppLayout;
