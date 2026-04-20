import React from 'react';
import { Box, Typography, Paper, Grid, Button, List, ListItem, ListItemText, CircularProgress, Chip } from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import BuildIcon from '@mui/icons-material/Build';
import BugReportIcon from '@mui/icons-material/BugReport';
import CompileIcon from '@mui/icons-material/Code';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useProject } from '@/hooks/useProject';
import { runsApi } from '@/api/runs';
import { explorerApi } from '@/api/explorer';
import { useDbt } from '@/hooks/useDbt';
import StatusBadge from '@/components/shared/StatusBadge';
import DagGraph from '@/components/shared/DagGraph';
import { formatDistanceToNow } from 'date-fns';

const ProjectDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { project, stats, isLoading, projectId } = useProject();
  const { execute } = useDbt({ projectId });

  const { data: runs } = useQuery({
    queryKey: ['runs', projectId],
    queryFn: () => runsApi.list(projectId),
    enabled: !!projectId,
  });

  const { data: dagData } = useQuery({
    queryKey: ['dag-preview', projectId],
    queryFn: () => explorerApi.getDag(projectId),
    enabled: !!projectId,
  });

  if (isLoading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
  }

  if (!project) return null;

  const recentRuns = runs?.slice(0, 5) || [];

  return (
    <Box>
      <Typography variant="h4" gutterBottom>{project.name}</Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom sx={{ fontFamily: 'monospace' }}>
        {project.path}
      </Typography>

      {/* Stats Cards */}
      <Grid container spacing={2} sx={{ mt: 2, mb: 3 }}>
        <Grid item xs={6} md={3}>
          <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h4" color="primary">{stats?.model_count ?? 0}</Typography>
            <Typography variant="body2" color="text.secondary">Models</Typography>
          </Paper>
        </Grid>
        <Grid item xs={6} md={3}>
          <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h4" color="primary">{stats?.test_count ?? 0}</Typography>
            <Typography variant="body2" color="text.secondary">Tests</Typography>
          </Paper>
        </Grid>
        <Grid item xs={6} md={3}>
          <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
            <Typography variant="h4" color="primary">{stats?.source_count ?? 0}</Typography>
            <Typography variant="body2" color="text.secondary">Sources</Typography>
          </Paper>
        </Grid>
        <Grid item xs={6} md={3}>
          <Paper variant="outlined" sx={{ p: 2, textAlign: 'center' }}>
            {stats?.last_run_status ? (
              <StatusBadge status={stats.last_run_status} size="medium" />
            ) : (
              <Typography variant="body2" color="text.secondary">No runs yet</Typography>
            )}
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {stats?.last_run_at ? formatDistanceToNow(new Date(stats.last_run_at), { addSuffix: true }) : 'Last Run'}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Quick Actions */}
      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Typography variant="h6" gutterBottom>Quick Actions</Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="contained" startIcon={<PlayArrowIcon />} onClick={() => execute('run')}>
            dbt run
          </Button>
          <Button variant="outlined" startIcon={<BuildIcon />} onClick={() => execute('build')}>
            dbt build
          </Button>
          <Button variant="outlined" startIcon={<BugReportIcon />} onClick={() => execute('test')}>
            dbt test
          </Button>
          <Button variant="outlined" startIcon={<CompileIcon />} onClick={() => execute('compile')}>
            dbt compile
          </Button>
        </Box>
      </Paper>

      <Grid container spacing={3}>
        {/* Recent Runs */}
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="h6">Recent Runs</Typography>
              <Button size="small" onClick={() => navigate(`/projects/${projectId}/runs`)}>View All</Button>
            </Box>
            {recentRuns.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No runs yet</Typography>
            ) : (
              <List dense disablePadding>
                {recentRuns.map((run) => (
                  <ListItem key={run.id} divider>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <StatusBadge status={run.status} />
                          <Chip label={run.command} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />
                        </Box>
                      }
                      secondary={run.started_at ? formatDistanceToNow(new Date(run.started_at), { addSuffix: true }) : undefined}
                    />
                  </ListItem>
                ))}
              </List>
            )}
          </Paper>
        </Grid>

        {/* Mini DAG */}
        <Grid item xs={12} md={6}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="h6">Lineage Preview</Typography>
              <Button size="small" onClick={() => navigate(`/projects/${projectId}/explorer`)}>Full View</Button>
            </Box>
            {dagData?.nodes && dagData.nodes.length > 0 ? (
              <DagGraph
                nodes={dagData.nodes}
                edges={dagData.edges ?? []}
                height="250px"
                onNodeClick={(nodeId) => navigate(`/projects/${projectId}/models/${nodeId}`)}
              />
            ) : (
              <Typography variant="body2" color="text.secondary">No lineage data available. Run dbt compile first.</Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default ProjectDashboard;
