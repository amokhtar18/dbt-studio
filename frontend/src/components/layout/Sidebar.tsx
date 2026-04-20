import React from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Box,
  Divider,
  Tooltip,
} from '@mui/material';
import ViewModuleIcon from '@mui/icons-material/ViewModule';
import BugReportIcon from '@mui/icons-material/BugReport';
import StorageIcon from '@mui/icons-material/Storage';
import GrainIcon from '@mui/icons-material/Grain';
import CameraAltIcon from '@mui/icons-material/CameraAlt';
import CodeIcon from '@mui/icons-material/Code';
import AnalyticsIcon from '@mui/icons-material/Analytics';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import DescriptionIcon from '@mui/icons-material/Description';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import ShieldIcon from '@mui/icons-material/Shield';
import GitHubIcon from '@mui/icons-material/GitHub';
import SettingsIcon from '@mui/icons-material/Settings';
import DashboardIcon from '@mui/icons-material/Dashboard';
import SpeedIcon from '@mui/icons-material/Speed';
import PublicIcon from '@mui/icons-material/Public';
import TerminalIcon from '@mui/icons-material/Terminal';
import { useAppStore } from '@/store';

const SIDEBAR_WIDTH = 240;
const SIDEBAR_COLLAPSED_WIDTH = 64;

interface NavItem {
  label: string;
  icon: React.ReactNode;
  path: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams<{ id: string }>();
  const { sidebarOpen } = useAppStore();

  const projectBase = id ? `/projects/${id}` : '';

  const navGroups: NavGroup[] = id
    ? [
        {
          title: 'OVERVIEW',
          items: [
            { label: 'Dashboard', icon: <DashboardIcon />, path: `${projectBase}` },
          ],
        },
        {
          title: 'DEVELOP',
          items: [
            { label: 'Models', icon: <ViewModuleIcon />, path: `${projectBase}/models` },
            { label: 'Tests', icon: <BugReportIcon />, path: `${projectBase}/tests` },
            { label: 'Sources', icon: <StorageIcon />, path: `${projectBase}/sources` },
            { label: 'Seeds', icon: <GrainIcon />, path: `${projectBase}/seeds` },
            { label: 'Snapshots', icon: <CameraAltIcon />, path: `${projectBase}/snapshots` },
            { label: 'Macros', icon: <CodeIcon />, path: `${projectBase}/macros` },
            { label: 'Analyses', icon: <AnalyticsIcon />, path: `${projectBase}/analyses` },
          ],
        },
        {
          title: 'EXPLORE',
          items: [
            { label: 'DAG/Lineage', icon: <AccountTreeIcon />, path: `${projectBase}/explorer` },
            { label: 'Docs', icon: <DescriptionIcon />, path: `${projectBase}/docs` },
            { label: 'Exposures', icon: <PublicIcon />, path: `${projectBase}/exposures` },
            { label: 'Metrics', icon: <SpeedIcon />, path: `${projectBase}/metrics` },
          ],
        },
        {
          title: 'DEPLOY',
          items: [
            { label: 'Run Center', icon: <PlayArrowIcon />, path: `${projectBase}/runs` },
            { label: 'Query Console', icon: <TerminalIcon />, path: `${projectBase}/query` },
          ],
        },
        {
          title: 'MANAGE',
          items: [
            { label: 'Governance', icon: <ShieldIcon />, path: `${projectBase}/governance` },
            { label: 'Git', icon: <GitHubIcon />, path: `${projectBase}/git` },
            { label: 'Settings', icon: <SettingsIcon />, path: '/settings' },
          ],
        },
      ]
    : [
        {
          title: '',
          items: [
            { label: 'Projects', icon: <DashboardIcon />, path: '/' },
            { label: 'Settings', icon: <SettingsIcon />, path: '/settings' },
          ],
        },
      ];

  const isActive = (path: string) => {
    if (path === projectBase) return location.pathname === path;
    return location.pathname.startsWith(path);
  };

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: sidebarOpen ? SIDEBAR_WIDTH : SIDEBAR_COLLAPSED_WIDTH,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: sidebarOpen ? SIDEBAR_WIDTH : SIDEBAR_COLLAPSED_WIDTH,
          boxSizing: 'border-box',
          transition: 'width 225ms cubic-bezier(0.4, 0, 0.6, 1)',
          overflowX: 'hidden',
        },
      }}
    >
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ width: 32, height: 32, bgcolor: '#FF694B', borderRadius: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Typography variant="body2" sx={{ color: '#fff', fontWeight: 700 }}>dbt</Typography>
        </Box>
        {sidebarOpen && (
          <Typography variant="h6" sx={{ color: '#fff', fontWeight: 600, whiteSpace: 'nowrap' }}>
            Studio
          </Typography>
        )}
      </Box>
      <Divider sx={{ borderColor: 'rgba(255,255,255,0.12)' }} />

      {navGroups.map((group, gIdx) => (
        <Box key={gIdx}>
          {group.title && sidebarOpen && (
            <Typography variant="overline" sx={{ px: 2, pt: 2, pb: 0.5, display: 'block', color: 'rgba(255,255,255,0.5)', fontSize: '11px' }}>
              {group.title}
            </Typography>
          )}
          <List dense disablePadding>
            {group.items.map((item) => (
              <ListItem key={item.path} disablePadding>
                <Tooltip title={sidebarOpen ? '' : item.label} placement="right">
                  <ListItemButton
                    onClick={() => navigate(item.path)}
                    selected={isActive(item.path)}
                    sx={{
                      px: sidebarOpen ? 2 : 2.5,
                      py: 0.75,
                      '&.Mui-selected': {
                        bgcolor: 'rgba(255, 105, 75, 0.16)',
                        '&:hover': { bgcolor: 'rgba(255, 105, 75, 0.24)' },
                      },
                      '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' },
                    }}
                  >
                    <ListItemIcon sx={{ color: isActive(item.path) ? '#FF694B' : 'rgba(255,255,255,0.7)', minWidth: sidebarOpen ? 36 : 'auto' }}>
                      {item.icon}
                    </ListItemIcon>
                    {sidebarOpen && (
                      <ListItemText
                        primary={item.label}
                        primaryTypographyProps={{
                          fontSize: '14px',
                          color: isActive(item.path) ? '#FF694B' : 'rgba(255,255,255,0.9)',
                        }}
                      />
                    )}
                  </ListItemButton>
                </Tooltip>
              </ListItem>
            ))}
          </List>
          {gIdx < navGroups.length - 1 && <Divider sx={{ borderColor: 'rgba(255,255,255,0.08)', my: 1 }} />}
        </Box>
      ))}
    </Drawer>
  );
};

export default Sidebar;
