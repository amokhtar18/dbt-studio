import React, { useState } from 'react';
import {
  Box, Typography, Button, Card, CardContent, CardActions, Grid, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, Select, MenuItem, FormControl, InputLabel,
  Chip, IconButton, CircularProgress,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import DeleteIcon from '@mui/icons-material/Delete';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { projectsApi } from '@/api/projects';
import { useAppStore } from '@/store';
import StatusBadge from '@/components/shared/StatusBadge';
import EmptyState from '@/components/shared/EmptyState';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import toast from 'react-hot-toast';

const ADAPTERS = [
  { value: 'duckdb', label: 'DuckDB' },
  { value: 'postgres', label: 'PostgreSQL' },
  { value: 'snowflake', label: 'Snowflake' },
  { value: 'bigquery', label: 'BigQuery' },
];

const ProjectList: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setCurrentProject } = useAppStore();
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', path: '', adapter: 'duckdb' });
  const [importPath, setImportPath] = useState('');

  const { data: projects, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  });

  const createMutation = useMutation({
    mutationFn: projectsApi.create,
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setCurrentProject({ id: project.id, name: project.name, path: project.path });
      setCreateOpen(false);
      toast.success('Project created successfully');
      navigate(`/projects/${project.id}`);
    },
    onError: () => toast.error('Failed to create project'),
  });

  const importMutation = useMutation({
    mutationFn: projectsApi.importExisting,
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setCurrentProject({ id: project.id, name: project.name, path: project.path });
      setImportOpen(false);
      toast.success('Project imported successfully');
      navigate(`/projects/${project.id}`);
    },
    onError: () => toast.error('Failed to import project'),
  });

  const deleteMutation = useMutation({
    mutationFn: projectsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setDeleteConfirm(null);
      toast.success('Project deleted');
    },
    onError: () => toast.error('Failed to delete project'),
  });

  const handleCreate = () => {
    if (!form.name.trim()) { toast.error('Project name is required'); return; }
    createMutation.mutate({ name: form.name, path: form.path, adapter: form.adapter });
  };

  const handleImport = () => {
    if (!importPath.trim()) { toast.error('Path is required'); return; }
    importMutation.mutate({ path: importPath });
  };

  const handleOpenProject = (project: { id: string; name: string; path: string }) => {
    setCurrentProject({ id: project.id, name: project.name, path: project.path });
    navigate(`/projects/${project.id}`);
  };

  if (isLoading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Projects</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<FolderOpenIcon />} onClick={() => setImportOpen(true)}>
            Import Existing
          </Button>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
            Create New Project
          </Button>
        </Box>
      </Box>

      {!projects || projects.length === 0 ? (
        <EmptyState
          title="No Projects Yet"
          description="Create a new dbt project or import an existing one to get started."
          actionLabel="Create Project"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <Grid container spacing={3}>
          {projects.map((project) => (
            <Grid item xs={12} sm={6} md={4} key={project.id}>
              <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column', cursor: 'pointer', '&:hover': { borderColor: 'primary.main' } }} onClick={() => handleOpenProject(project)}>
                <CardContent sx={{ flexGrow: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <Typography variant="h6" gutterBottom>{project.name}</Typography>
                    <IconButton size="small" onClick={(e) => { e.stopPropagation(); setDeleteConfirm(project.id); }}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <Chip label={project.adapter} size="small" sx={{ mb: 1 }} />
                  <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace', fontSize: '12px', mb: 1 }}>
                    {project.path}
                  </Typography>
                  {project.last_run_status && (
                    <Box sx={{ mt: 1 }}>
                      <StatusBadge status={project.last_run_status} />
                    </Box>
                  )}
                </CardContent>
                <CardActions>
                  <Button size="small" onClick={(e) => { e.stopPropagation(); handleOpenProject(project); }}>Open</Button>
                </CardActions>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Create Project Dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Project</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Project Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} sx={{ mt: 1, mb: 2 }} />
          <TextField fullWidth label="Project Path" placeholder="/path/to/project" value={form.path} onChange={(e) => setForm({ ...form, path: e.target.value })} sx={{ mb: 2 }} />
          <FormControl fullWidth>
            <InputLabel>Adapter</InputLabel>
            <Select value={form.adapter} label="Adapter" onChange={(e) => setForm({ ...form, adapter: e.target.value })}>
              {ADAPTERS.map((a) => <MenuItem key={a.value} value={a.value}>{a.label}</MenuItem>)}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={createMutation.isPending}>
            {createMutation.isPending ? <CircularProgress size={20} /> : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Import Dialog */}
      <Dialog open={importOpen} onClose={() => setImportOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Import Existing Project</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Project Path" placeholder="/path/to/existing/dbt/project" value={importPath} onChange={(e) => setImportPath(e.target.value)} sx={{ mt: 1 }} helperText="Path to an existing dbt project directory containing dbt_project.yml" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImportOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleImport} disabled={importMutation.isPending}>
            {importMutation.isPending ? <CircularProgress size={20} /> : 'Import'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={deleteConfirm !== null}
        title="Delete Project"
        message="Are you sure you want to delete this project? This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => deleteConfirm && deleteMutation.mutate(deleteConfirm)}
        onCancel={() => setDeleteConfirm(null)}
        severity="error"
      />
    </Box>
  );
};

export default ProjectList;
