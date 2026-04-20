import React, { useState } from 'react';
import {
  Box, Typography, Paper, Button, List, ListItem, ListItemText, ListItemButton,
  CircularProgress, Grid, Chip, TextField, Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { macrosApi } from '@/api/macros';
import SqlEditor from '@/components/shared/SqlEditor';
import EmptyState from '@/components/shared/EmptyState';
import LogStream from '@/components/shared/LogStream';
import { useDbt } from '@/hooks/useDbt';
import toast from 'react-hot-toast';
import { Macro } from '@/types';

const MacrosPage: React.FC = () => {
  const { projectId } = useProject();
  const { logs } = useDbt({ projectId });
  const [selectedMacro, setSelectedMacro] = useState<Macro | null>(null);
  const [sql, setSql] = useState('');
  const [runOpOpen, setRunOpOpen] = useState(false);
  const [opMacro, setOpMacro] = useState('');
  const [opArgs, setOpArgs] = useState('');

  const { data: macros, isLoading } = useQuery({
    queryKey: ['macros', projectId],
    queryFn: () => macrosApi.list(projectId),
    enabled: !!projectId,
  });

  const runOpMutation = useMutation({
    mutationFn: () => {
      let args: Record<string, unknown> = {};
      if (opArgs.trim()) {
        try { args = JSON.parse(opArgs); } catch { args = {}; }
      }
      return macrosApi.runOperation(projectId, { macro: opMacro, args });
    },
    onSuccess: () => {
      setRunOpOpen(false);
      toast.success('Operation started');
    },
    onError: () => toast.error('Failed to run operation'),
  });

  const saveMutation = useMutation({
    mutationFn: () => macrosApi.update(projectId, selectedMacro!.id, { raw_sql: sql }),
    onSuccess: () => toast.success('Macro saved'),
    onError: () => toast.error('Failed to save'),
  });

  const handleSelect = (macro: Macro) => {
    setSelectedMacro(macro);
    setSql(macro.raw_sql);
  };

  const groupedMacros = (macros || []).reduce((acc, m) => {
    const pkg = m.package_name || 'project';
    if (!acc[pkg]) acc[pkg] = [];
    acc[pkg].push(m);
    return acc;
  }, {} as Record<string, Macro[]>);

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h4">Macros</Typography>
        <Button variant="contained" startIcon={<PlayArrowIcon />} onClick={() => setRunOpOpen(true)}>
          Run Operation
        </Button>
      </Box>

      <Grid container spacing={2} sx={{ height: 'calc(100vh - 200px)' }}>
        <Grid item xs={12} md={3}>
          <Paper variant="outlined" sx={{ height: '100%', overflow: 'auto' }}>
            {Object.entries(groupedMacros).map(([pkg, items]) => (
              <Box key={pkg}>
                <Typography variant="overline" sx={{ px: 2, pt: 1, display: 'block', color: 'text.secondary' }}>
                  {pkg}
                </Typography>
                <List dense disablePadding>
                  {items.map((m) => (
                    <ListItem key={m.id} disablePadding>
                      <ListItemButton selected={selectedMacro?.id === m.id} onClick={() => handleSelect(m)}>
                        <ListItemText primary={m.name} primaryTypographyProps={{ fontSize: '13px', fontFamily: 'monospace' }} />
                      </ListItemButton>
                    </ListItem>
                  ))}
                </List>
              </Box>
            ))}
          </Paper>
        </Grid>

        <Grid item xs={12} md={9}>
          {selectedMacro ? (
            <Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Box>
                  <Typography variant="h6">{selectedMacro.name}</Typography>
                  <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5 }}>
                    {selectedMacro.arguments.map((arg) => (
                      <Chip key={arg.name} label={arg.name} size="small" variant="outlined" />
                    ))}
                  </Box>
                </Box>
                <Button variant="contained" onClick={() => saveMutation.mutate()}>Save</Button>
              </Box>
              <SqlEditor value={sql} onChange={setSql} height="400px" />
              {selectedMacro.description && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  {selectedMacro.description}
                </Typography>
              )}
            </Box>
          ) : (
            <EmptyState title="Select a Macro" description="Choose a macro from the list to view and edit." />
          )}
        </Grid>
      </Grid>

      <Dialog open={runOpOpen} onClose={() => setRunOpOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Run Operation</DialogTitle>
        <DialogContent>
          <TextField fullWidth size="small" label="Macro Name" value={opMacro} onChange={(e) => setOpMacro(e.target.value)} sx={{ mt: 1, mb: 2 }} placeholder="e.g. my_macro" />
          <TextField fullWidth size="small" label="Arguments (JSON)" multiline rows={3} value={opArgs} onChange={(e) => setOpArgs(e.target.value)} placeholder='{"key": "value"}' sx={{ fontFamily: 'monospace' }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRunOpOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => runOpMutation.mutate()} disabled={!opMacro}>Execute</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MacrosPage;
