import React, { useState } from 'react';
import {
  Box, Typography, Paper, Button, List, ListItem, ListItemText, ListItemButton,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField, Select, MenuItem,
  FormControl, InputLabel, CircularProgress, Chip, Grid,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { governanceApi } from '@/api/governance';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';
import { Exposure } from '@/types';

const EXPOSURE_TYPES = ['dashboard', 'notebook', 'analysis', 'ml', 'application'] as const;
const MATURITY_LEVELS = ['high', 'medium', 'low'] as const;

const ExposuresPage: React.FC = () => {
  const { projectId } = useProject();
  const queryClient = useQueryClient();
  const [selectedExposure, setSelectedExposure] = useState<Exposure | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    name: '', type: 'dashboard' as Exposure['type'], maturity: 'medium' as Exposure['maturity'],
    url: '', description: '', owner_name: '', owner_email: '', depends_on: '',
  });

  const { data: exposures, isLoading } = useQuery({
    queryKey: ['exposures', projectId],
    queryFn: () => governanceApi.getExposures(projectId),
    enabled: !!projectId,
  });

  const createMutation = useMutation({
    mutationFn: () => governanceApi.createExposure(projectId, {
      name: form.name,
      type: form.type,
      maturity: form.maturity,
      url: form.url,
      description: form.description,
      owner: { name: form.owner_name, email: form.owner_email },
      depends_on: form.depends_on.split(',').map((s) => s.trim()).filter(Boolean),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exposures', projectId] });
      setAddOpen(false);
      toast.success('Exposure created');
    },
    onError: () => toast.error('Failed to create exposure'),
  });

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h4">Exposures</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAddOpen(true)}>Add Exposure</Button>
      </Box>

      <Grid container spacing={2}>
        <Grid item xs={12} md={4}>
          <Paper variant="outlined" sx={{ maxHeight: 'calc(100vh - 200px)', overflow: 'auto' }}>
            {!exposures || exposures.length === 0 ? (
              <EmptyState title="No Exposures" description="Add exposures to document downstream usage." actionLabel="Add Exposure" onAction={() => setAddOpen(true)} />
            ) : (
              <List dense disablePadding>
                {exposures.map((exp) => (
                  <ListItem key={exp.id} disablePadding>
                    <ListItemButton selected={selectedExposure?.id === exp.id} onClick={() => setSelectedExposure(exp)}>
                      <ListItemText primary={exp.name} secondary={<Chip label={exp.type} size="small" />} />
                    </ListItemButton>
                  </ListItem>
                ))}
              </List>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={8}>
          {selectedExposure ? (
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Typography variant="h5" gutterBottom>{selectedExposure.name}</Typography>
              <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
                <Chip label={selectedExposure.type} color="primary" size="small" />
                <Chip label={selectedExposure.maturity} size="small" variant="outlined" />
              </Box>
              {selectedExposure.description && <Typography variant="body1" sx={{ mb: 2 }}>{selectedExposure.description}</Typography>}
              {selectedExposure.url && (
                <Typography variant="body2" sx={{ mb: 1 }}>
                  URL: <a href={selectedExposure.url} target="_blank" rel="noopener noreferrer">{selectedExposure.url}</a>
                </Typography>
              )}
              <Typography variant="body2" sx={{ mb: 1 }}>Owner: {selectedExposure.owner.name} {selectedExposure.owner.email && `(${selectedExposure.owner.email})`}</Typography>
              {selectedExposure.depends_on.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>Dependencies</Typography>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {selectedExposure.depends_on.map((dep) => <Chip key={dep} label={dep} size="small" variant="outlined" />)}
                  </Box>
                </Box>
              )}
            </Paper>
          ) : (
            <EmptyState title="Select an Exposure" description="Choose an exposure from the list to view details." />
          )}
        </Grid>
      </Grid>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Exposure</DialogTitle>
        <DialogContent>
          <TextField fullWidth size="small" label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} sx={{ mt: 1, mb: 2 }} />
          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Type</InputLabel>
            <Select value={form.type} label="Type" onChange={(e) => setForm({ ...form, type: e.target.value as Exposure['type'] })}>
              {EXPOSURE_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Maturity</InputLabel>
            <Select value={form.maturity} label="Maturity" onChange={(e) => setForm({ ...form, maturity: e.target.value as Exposure['maturity'] })}>
              {MATURITY_LEVELS.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField fullWidth size="small" label="URL" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth size="small" label="Description" multiline rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth size="small" label="Owner Name" value={form.owner_name} onChange={(e) => setForm({ ...form, owner_name: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth size="small" label="Owner Email" value={form.owner_email} onChange={(e) => setForm({ ...form, owner_email: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth size="small" label="Depends On" value={form.depends_on} onChange={(e) => setForm({ ...form, depends_on: e.target.value })} helperText="Comma-separated model refs" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => createMutation.mutate()} disabled={!form.name}>Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ExposuresPage;
