import React, { useState } from 'react';
import {
  Box, Typography, Paper, Tabs, Tab, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, Select, MenuItem, FormControl, InputLabel, CircularProgress,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { governanceApi } from '@/api/governance';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';

const METRIC_TYPES = ['simple', 'ratio', 'cumulative', 'derived'] as const;

const MetricsPage: React.FC = () => {
  const { projectId } = useProject();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(0);
  const [addMetricOpen, setAddMetricOpen] = useState(false);
  const [metricForm, setMetricForm] = useState<{ name: string; type: 'simple' | 'ratio' | 'cumulative' | 'derived'; label: string; description: string; expression: string }>({ name: '', type: 'simple', label: '', description: '', expression: '' });

  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ['metrics', projectId],
    queryFn: () => governanceApi.getMetrics(projectId),
    enabled: !!projectId,
  });

  const { data: semanticModels, isLoading: smLoading } = useQuery({
    queryKey: ['semantic-models', projectId],
    queryFn: () => governanceApi.getSemanticModels(projectId),
    enabled: !!projectId && activeTab === 1,
  });

  const { data: savedQueries, isLoading: sqLoading } = useQuery({
    queryKey: ['saved-queries', projectId],
    queryFn: () => governanceApi.getSavedQueries(projectId),
    enabled: !!projectId && activeTab === 2,
  });

  const createMetricMutation = useMutation({
    mutationFn: () => governanceApi.createMetric(projectId, metricForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['metrics', projectId] });
      setAddMetricOpen(false);
      toast.success('Metric created');
    },
    onError: () => toast.error('Failed to create metric'),
  });

  const isLoading = metricsLoading || (activeTab === 1 && smLoading) || (activeTab === 2 && sqLoading);

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h4">Metrics & Semantic Layer</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAddMetricOpen(true)}>Add Metric</Button>
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
        <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)}>
          <Tab label={`Metrics (${metrics?.length || 0})`} />
          <Tab label={`Semantic Models (${semanticModels?.length || 0})`} />
          <Tab label={`Saved Queries (${savedQueries?.length || 0})`} />
        </Tabs>
      </Box>

      {activeTab === 0 && (
        !metrics || metrics.length === 0 ? (
          <EmptyState title="No Metrics" description="Create metrics to define business logic." actionLabel="Add Metric" onAction={() => setAddMetricOpen(true)} />
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Label</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Description</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {metrics.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{m.name}</TableCell>
                    <TableCell><Chip label={m.type} size="small" /></TableCell>
                    <TableCell>{m.label}</TableCell>
                    <TableCell>{m.description}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )
      )}

      {activeTab === 1 && (
        !semanticModels || semanticModels.length === 0 ? (
          <EmptyState title="No Semantic Models" description="Semantic models define entities, dimensions, and measures." />
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Model</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Entities</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Dimensions</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Measures</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {semanticModels.map((sm) => (
                  <TableRow key={sm.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{sm.name}</TableCell>
                    <TableCell>{sm.model}</TableCell>
                    <TableCell>{sm.entities.length}</TableCell>
                    <TableCell>{sm.dimensions.length}</TableCell>
                    <TableCell>{sm.measures.length}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )
      )}

      {activeTab === 2 && (
        !savedQueries || savedQueries.length === 0 ? (
          <EmptyState title="No Saved Queries" description="Saved queries combine metrics and dimensions for common use cases." />
        ) : (
          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Description</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Metrics</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>Group By</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {savedQueries.map((sq) => (
                  <TableRow key={sq.id}>
                    <TableCell>{sq.name}</TableCell>
                    <TableCell>{sq.description}</TableCell>
                    <TableCell>{sq.metrics.join(', ')}</TableCell>
                    <TableCell>{sq.group_by.join(', ')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )
      )}

      <Dialog open={addMetricOpen} onClose={() => setAddMetricOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Metric</DialogTitle>
        <DialogContent>
          <TextField fullWidth size="small" label="Name" value={metricForm.name} onChange={(e) => setMetricForm({ ...metricForm, name: e.target.value })} sx={{ mt: 1, mb: 2 }} />
          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Type</InputLabel>
            <Select value={metricForm.type} label="Type" onChange={(e) => setMetricForm({ ...metricForm, type: e.target.value as 'simple' | 'ratio' | 'cumulative' | 'derived' })}>
              {METRIC_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField fullWidth size="small" label="Label" value={metricForm.label} onChange={(e) => setMetricForm({ ...metricForm, label: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth size="small" label="Description" multiline rows={2} value={metricForm.description} onChange={(e) => setMetricForm({ ...metricForm, description: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth size="small" label="Expression" value={metricForm.expression} onChange={(e) => setMetricForm({ ...metricForm, expression: e.target.value })} placeholder="e.g. count(distinct customer_id)" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddMetricOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => createMetricMutation.mutate()} disabled={!metricForm.name}>Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MetricsPage;
