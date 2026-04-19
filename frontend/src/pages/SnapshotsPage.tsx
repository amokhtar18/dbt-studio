import React, { useState } from 'react';
import {
  Box, Typography, Paper, Button, List, ListItem, ListItemText, ListItemButton,
  CircularProgress, Grid,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { snapshotsApi } from '@/api/snapshots';
import { useDbt } from '@/hooks/useDbt';
import SqlEditor from '@/components/shared/SqlEditor';
import ResourceForm from '@/components/shared/ResourceForm';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';
import { Snapshot } from '@/types';

const SNAPSHOT_SCHEMA = [
  { name: 'strategy', label: 'Strategy', type: 'select' as const, options: [
    { value: 'timestamp', label: 'Timestamp' },
    { value: 'check', label: 'Check' },
  ]},
  { name: 'unique_key', label: 'Unique Key', type: 'text' as const, required: true },
  { name: 'updated_at', label: 'Updated At Column', type: 'text' as const, helperText: 'Required for timestamp strategy' },
  { name: 'check_cols', label: 'Check Columns', type: 'tags' as const, helperText: 'Required for check strategy' },
];

const SnapshotsPage: React.FC = () => {
  const { projectId } = useProject();
  const { execute } = useDbt({ projectId });
  const queryClient = useQueryClient();
  const [selectedSnapshot, setSelectedSnapshot] = useState<Snapshot | null>(null);
  const [sql, setSql] = useState('');
  const [config, setConfig] = useState<Record<string, unknown>>({});

  const { data: snapshots, isLoading } = useQuery({
    queryKey: ['snapshots', projectId],
    queryFn: () => snapshotsApi.list(projectId),
    enabled: !!projectId,
  });

  const updateMutation = useMutation({
    mutationFn: () => snapshotsApi.update(projectId, selectedSnapshot!.id, { raw_sql: sql, ...config } as Partial<Snapshot>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['snapshots', projectId] });
      toast.success('Snapshot saved');
    },
    onError: () => toast.error('Failed to save'),
  });

  const handleSelect = (snapshot: Snapshot) => {
    setSelectedSnapshot(snapshot);
    setSql(snapshot.raw_sql);
    setConfig({ strategy: snapshot.strategy, unique_key: snapshot.unique_key, updated_at: snapshot.updated_at, check_cols: snapshot.check_cols });
  };

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h4">Snapshots</Typography>
        <Button variant="contained" startIcon={<PlayArrowIcon />} onClick={() => execute('snapshot')}>
          Run dbt snapshot
        </Button>
      </Box>

      <Grid container spacing={2} sx={{ height: 'calc(100vh - 200px)' }}>
        <Grid item xs={12} md={3}>
          <Paper variant="outlined" sx={{ height: '100%', overflow: 'auto' }}>
            {!snapshots || snapshots.length === 0 ? (
              <Box sx={{ p: 2 }}><Typography variant="body2" color="text.secondary">No snapshots</Typography></Box>
            ) : (
              <List dense disablePadding>
                {snapshots.map((s) => (
                  <ListItem key={s.id} disablePadding>
                    <ListItemButton selected={selectedSnapshot?.id === s.id} onClick={() => handleSelect(s)}>
                      <ListItemText primary={s.name} secondary={s.strategy} />
                    </ListItemButton>
                  </ListItem>
                ))}
              </List>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={9}>
          {selectedSnapshot ? (
            <Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">{selectedSnapshot.name}</Typography>
                <Button variant="contained" onClick={() => updateMutation.mutate()}>Save</Button>
              </Box>
              <SqlEditor value={sql} onChange={setSql} height="300px" />
              <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
                <Typography variant="subtitle2" gutterBottom>Configuration</Typography>
                <ResourceForm schema={SNAPSHOT_SCHEMA} values={config} onChange={setConfig} />
              </Paper>
            </Box>
          ) : (
            <EmptyState title="Select a Snapshot" description="Choose a snapshot from the list to edit." />
          )}
        </Grid>
      </Grid>
    </Box>
  );
};

export default SnapshotsPage;
