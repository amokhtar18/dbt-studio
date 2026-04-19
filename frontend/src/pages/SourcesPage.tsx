import React, { useState } from 'react';
import {
  Box, Typography, Paper, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, List, ListItem, ListItemText, ListItemButton, Chip, CircularProgress,
  Accordion, AccordionSummary, AccordionDetails, IconButton, Grid,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import RefreshIcon from '@mui/icons-material/Refresh';
import DeleteIcon from '@mui/icons-material/Delete';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { sourcesApi } from '@/api/sources';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';
import { Source } from '@/types';

const SourcesPage: React.FC = () => {
  const { projectId } = useProject();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);
  const [form, setForm] = useState({ name: '', database: '', schema: '', tables: '' });

  const { data: sources, isLoading } = useQuery({
    queryKey: ['sources', projectId],
    queryFn: () => sourcesApi.list(projectId),
    enabled: !!projectId,
  });

  const createMutation = useMutation({
    mutationFn: () => sourcesApi.create(projectId, {
      name: form.name,
      database: form.database,
      schema: form.schema,
      tables: form.tables.split(',').map((t) => ({ name: t.trim() })).filter((t) => t.name),
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sources', projectId] });
      setAddOpen(false);
      setForm({ name: '', database: '', schema: '', tables: '' });
      toast.success('Source created');
    },
    onError: () => toast.error('Failed to create source'),
  });

  const freshnessMutation = useMutation({
    mutationFn: (sourceId?: string) => sourcesApi.checkFreshness(projectId, sourceId),
    onSuccess: () => toast.success('Freshness check started'),
    onError: () => toast.error('Failed to check freshness'),
  });

  const deleteMutation = useMutation({
    mutationFn: (sourceId: string) => sourcesApi.delete(projectId, sourceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sources', projectId] });
      setSelectedSource(null);
      toast.success('Source deleted');
    },
    onError: () => toast.error('Failed to delete source'),
  });

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  const groupedSources = (sources || []).reduce((acc, source) => {
    if (!acc[source.source_name]) acc[source.source_name] = [];
    acc[source.source_name].push(source);
    return acc;
  }, {} as Record<string, Source[]>);

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h4">Sources</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<RefreshIcon />} onClick={() => freshnessMutation.mutate(undefined)}>
            Check Freshness
          </Button>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAddOpen(true)}>
            Add Source
          </Button>
        </Box>
      </Box>

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Paper variant="outlined" sx={{ overflow: 'auto', maxHeight: 'calc(100vh - 200px)' }}>
            {Object.keys(groupedSources).length === 0 ? (
              <EmptyState title="No Sources" description="Add external data sources." actionLabel="Add Source" onAction={() => setAddOpen(true)} />
            ) : (
              Object.entries(groupedSources).map(([sourceName, items]) => (
                <Accordion key={sourceName} disableGutters elevation={0}>
                  <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                    <Typography variant="subtitle2">{sourceName}</Typography>
                    <Chip label={items.length} size="small" sx={{ ml: 1 }} />
                  </AccordionSummary>
                  <AccordionDetails sx={{ p: 0 }}>
                    <List dense disablePadding>
                      {items.map((source) => (
                        <ListItem key={source.id} disablePadding>
                          <ListItemButton
                            selected={selectedSource?.id === source.id}
                            onClick={() => setSelectedSource(source)}
                          >
                            <ListItemText primary={source.name} secondary={`${source.database}.${source.schema}`} />
                          </ListItemButton>
                        </ListItem>
                      ))}
                    </List>
                  </AccordionDetails>
                </Accordion>
              ))
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={8}>
          {selectedSource ? (
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                <Box>
                  <Typography variant="h5">{selectedSource.name}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {selectedSource.database}.{selectedSource.schema}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button size="small" startIcon={<RefreshIcon />} onClick={() => freshnessMutation.mutate(selectedSource.id)}>
                    Check Freshness
                  </Button>
                  <IconButton size="small" color="error" onClick={() => deleteMutation.mutate(selectedSource.id)}>
                    <DeleteIcon />
                  </IconButton>
                </Box>
              </Box>

              <Typography variant="subtitle2" gutterBottom>Tables</Typography>
              <List dense>
                {selectedSource.tables.map((table) => (
                  <ListItem key={table.name}>
                    <ListItemText
                      primary={table.name}
                      secondary={table.description || 'No description'}
                    />
                  </ListItem>
                ))}
              </List>

              {selectedSource.freshness && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>Freshness Config</Typography>
                  {selectedSource.freshness.warn_after && (
                    <Chip label={`Warn after ${selectedSource.freshness.warn_after.count} ${selectedSource.freshness.warn_after.period}`} size="small" sx={{ mr: 1 }} />
                  )}
                  {selectedSource.freshness.error_after && (
                    <Chip label={`Error after ${selectedSource.freshness.error_after.count} ${selectedSource.freshness.error_after.period}`} size="small" color="error" />
                  )}
                </Box>
              )}

              {selectedSource.description && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>Description</Typography>
                  <Typography variant="body2">{selectedSource.description}</Typography>
                </Box>
              )}
            </Paper>
          ) : (
            <EmptyState title="Select a Source" description="Choose a source from the list to view details." />
          )}
        </Grid>
      </Grid>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Source</DialogTitle>
        <DialogContent>
          <TextField fullWidth size="small" label="Source Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} sx={{ mt: 1, mb: 2 }} />
          <TextField fullWidth size="small" label="Database" value={form.database} onChange={(e) => setForm({ ...form, database: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth size="small" label="Schema" value={form.schema} onChange={(e) => setForm({ ...form, schema: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth size="small" label="Tables" value={form.tables} onChange={(e) => setForm({ ...form, tables: e.target.value })} helperText="Comma-separated table names" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => createMutation.mutate()} disabled={!form.name}>Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SourcesPage;
