import React from 'react';
import { AppBar, Toolbar, IconButton, Typography, Box, Breadcrumbs, Link, Avatar, Select, MenuItem, FormControl } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import Brightness4Icon from '@mui/icons-material/Brightness4';
import Brightness7Icon from '@mui/icons-material/Brightness7';
import NotificationsIcon from '@mui/icons-material/Notifications';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '@/store';
import { projectsApi } from '@/api/projects';

const TopBar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toggleSidebar, currentProject, setCurrentProject, theme, toggleTheme } = useAppStore();

  const { data: projects } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  });

  const pathSegments = location.pathname.split('/').filter(Boolean);

  const buildBreadcrumbs = () => {
    const crumbs: { label: string; path: string }[] = [];
    if (pathSegments[0] === 'projects' && pathSegments[1]) {
      crumbs.push({ label: currentProject?.name || 'Project', path: `/projects/${pathSegments[1]}` });
      if (pathSegments[2]) {
        crumbs.push({ label: pathSegments[2].charAt(0).toUpperCase() + pathSegments[2].slice(1), path: `/projects/${pathSegments[1]}/${pathSegments[2]}` });
      }
    } else if (pathSegments[0] === 'settings') {
      crumbs.push({ label: 'Settings', path: '/settings' });
    }
    return crumbs;
  };

  const breadcrumbs = buildBreadcrumbs();

  const handleProjectChange = (projectId: string) => {
    const project = projects?.find((p) => p.id === projectId);
    if (project) {
      setCurrentProject({ id: project.id, name: project.name, path: project.path });
      navigate(`/projects/${project.id}`);
    }
  };

  return (
    <AppBar position="sticky" elevation={0} sx={{ bgcolor: 'background.paper', borderBottom: '1px solid', borderColor: 'divider' }}>
      <Toolbar variant="dense" sx={{ gap: 2 }}>
        <IconButton onClick={toggleSidebar} size="small">
          <MenuIcon />
        </IconButton>

        {projects && projects.length > 0 && (
          <FormControl size="small" sx={{ minWidth: 180 }}>
            <Select
              value={currentProject?.id || ''}
              onChange={(e) => handleProjectChange(e.target.value)}
              displayEmpty
              variant="outlined"
              sx={{ fontSize: '14px' }}
            >
              <MenuItem value="" disabled>Select Project</MenuItem>
              {projects.map((p) => (
                <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}

        <Breadcrumbs sx={{ flexGrow: 1 }}>
          <Link
            component="button"
            variant="body2"
            underline="hover"
            color="text.primary"
            onClick={() => navigate('/')}
          >
            Home
          </Link>
          {breadcrumbs.map((crumb, idx) => (
            <Link
              key={crumb.path}
              component="button"
              variant="body2"
              underline={idx === breadcrumbs.length - 1 ? 'none' : 'hover'}
              color={idx === breadcrumbs.length - 1 ? 'text.primary' : 'text.secondary'}
              onClick={() => navigate(crumb.path)}
            >
              {crumb.label}
            </Link>
          ))}
        </Breadcrumbs>

        <IconButton size="small" onClick={toggleTheme}>
          {theme === 'dark' ? <Brightness7Icon /> : <Brightness4Icon />}
        </IconButton>

        <IconButton size="small">
          <NotificationsIcon />
        </IconButton>

        <Avatar sx={{ width: 32, height: 32, bgcolor: '#FF694B', fontSize: '14px' }}>U</Avatar>
      </Toolbar>
    </AppBar>
  );
};

export default TopBar;
