import React, { useState } from 'react';
import {
  Box, Typography, Paper, Button, List, ListItem, ListItemText, ListItemButton,
  CircularProgress, TextField, Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import UploadIcon from '@mui/icons-material/Upload';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { seedsApi } from '@/api/seeds';
import { useDbt } from '@/hooks/useDbt';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';
import { Seed } from '@/types';

const SeedsPage: React.FC = () => {
  const { projectId } = useProject();
  const { execute } = useDbt({ projectId });
  const queryClient = useQueryClient();
  const [selectedSeed, setSelectedSeed] = useState<Seed | null>(null);
  const [csvContent, setCsvContent] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newContent, setNewContent] = useState('');

  const { data: seeds, isLoading } = useQuery({
    queryKey: ['seeds', projectId],
    queryFn: () => seedsApi.list(projectId),
    enabled: !!projectId,
  });

  const createMutation = useMutation({
    mutationFn: () => seedsApi.create(projectId, { name: newName, content: newContent }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seeds', projectId] });
      setAddOpen(false);
      setNewName('');
      setNewContent('');
      toast.success('Seed created');
    },
    onError: () => toast.error('Failed to create seed'),
  });

  const updateMutation = useMutation({
    mutationFn: () => seedsApi.update(projectId, selectedSeed!.id, { content: csvContent }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seeds', projectId] });
      toast.success('Seed saved');
    },
    onError: () => toast.error('Failed to save seed'),
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => seedsApi.upload(projectId, file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seeds', projectId] });
      toast.success('File uploaded');
    },
    onError: () => toast.error('Failed to upload'),
  });

  const handleSelectSeed = (seed: Seed) => {
    setSelectedSeed(seed);
    setCsvContent(seed.content);
  };

  const handleUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) uploadMutation.mutate(file);
    };
    input.click();
  };

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h4">Seeds</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<UploadIcon />} onClick={handleUpload}>Upload CSV</Button>
          <Button variant="outlined" startIcon={<AddIcon />} onClick={() => setAddOpen(true)}>New Seed</Button>
          <Button variant="contained" startIcon={<PlayArrowIcon />} onClick={() => execute('seed')}>Run dbt seed</Button>
        </Box>
      </Box>

      <Box sx={{ display: 'flex', gap: 2, height: 'calc(100vh - 200px)' }}>
        <Paper variant="outlined" sx={{ width: 250, overflow: 'auto', flexShrink: 0 }}>
          {!seeds || seeds.length === 0 ? (
            <Box sx={{ p: 2 }}><Typography variant="body2" color="text.secondary">No seeds</Typography></Box>
          ) : (
            <List dense disablePadding>
              {seeds.map((seed) => (
                <ListItem key={seed.id} disablePadding>
                  <ListItemButton selected={selectedSeed?.id === seed.id} onClick={() => handleSelectSeed(seed)}>
                    <ListItemText primary={seed.name} secondary={seed.path} primaryTypographyProps={{ fontSize: '14px' }} secondaryTypographyProps={{ fontSize: '11px', fontFamily: 'monospace' }} />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          )}
        </Paper>

        <Box sx={{ flexGrow: 1 }}>
          {selectedSeed ? (
            <Paper variant="outlined" sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="h6">{selectedSeed.name}</Typography>
                <Button variant="contained" size="small" onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending}>
                  Save
                </Button>
              </Box>
              <TextField
                fullWidth
                multiline
                value={csvContent}
                onChange={(e) => setCsvContent(e.target.value)}
                sx={{ flexGrow: 1, '& .MuiInputBase-root': { fontFamily: 'monospace', fontSize: '13px', height: '100%', alignItems: 'flex-start' } }}
                placeholder="id,name,value&#10;1,first,100&#10;2,second,200"
              />
            </Paper>
          ) : (
            <EmptyState title="Select a Seed" description="Choose a seed file to view and edit its CSV content." />
          )}
        </Box>
      </Box>

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Seed</DialogTitle>
        <DialogContent>
          <TextField fullWidth size="small" label="Seed Name" value={newName} onChange={(e) => setNewName(e.target.value)} sx={{ mt: 1, mb: 2 }} />
          <TextField fullWidth multiline rows={6} label="CSV Content" value={newContent} onChange={(e) => setNewContent(e.target.value)} placeholder="id,name,value&#10;1,first,100" sx={{ '& .MuiInputBase-root': { fontFamily: 'monospace' } }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => createMutation.mutate()} disabled={!newName}>Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SeedsPage;
