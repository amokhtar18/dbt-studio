import React, { useState } from 'react';
import {
  Box, Typography, Paper, Button, Select, MenuItem, FormControl, InputLabel,
  TextField, Checkbox, FormControlLabel, Grid, Chip, CircularProgress, Divider,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, IconButton,
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopIcon from '@mui/icons-material/Stop';
import ReplayIcon from '@mui/icons-material/Replay';
import DownloadIcon from '@mui/icons-material/Download';
import { useQuery } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { useDbt } from '@/hooks/useDbt';
import { runsApi } from '@/api/runs';
import SelectorBuilder from '@/components/shared/SelectorBuilder';
import LogStream from '@/components/shared/LogStream';
import StatusBadge from '@/components/shared/StatusBadge';
import { formatDistanceToNow } from 'date-fns';
import { useAppStore } from '@/store';
import toast from 'react-hot-toast';

const COMMANDS = ['run', 'build', 'test', 'seed', 'snapshot', 'compile', 'docs generate', 'source freshness', 'parse', 'clean', 'deps'];

const RunCenter: React.FC = () => {
  const { projectId } = useProject();
  const { execute, cancel, clearLogs, logs, isRunning, isStarting } = useDbt({ projectId });
  const { activeRun } = useAppStore();

  const [command, setCommand] = useState('run');
  const [selector, setSelector] = useState('');
  const [flags, setFlags] = useState({
    full_refresh: false,
    fail_fast: false,
    threads: '',
    target: '',
    vars: '',
    defer: false,
  });

  const { data: runs } = useQuery({
    queryKey: ['runs', projectId],
    queryFn: () => runsApi.list(projectId),
    enabled: !!projectId,
  });

  const buildCommandPreview = () => {
    let cmd = `dbt ${command}`;
    if (selector) cmd += ` --select ${selector}`;
    if (flags.full_refresh) cmd += ' --full-refresh';
    if (flags.fail_fast) cmd += ' --fail-fast';
    if (flags.threads) cmd += ` --threads ${flags.threads}`;
    if (flags.target) cmd += ` --target ${flags.target}`;
    if (flags.vars) cmd += ` --vars '${flags.vars}'`;
    if (flags.defer) cmd += ' --defer';
    return cmd;
  };

  const handleExecute = () => {
    const flagsObj: Record<string, unknown> = {};
    if (flags.full_refresh) flagsObj.full_refresh = true;
    if (flags.fail_fast) flagsObj.fail_fast = true;
    if (flags.threads) flagsObj.threads = parseInt(flags.threads);
    if (flags.target) flagsObj.target = flags.target;
    if (flags.vars) flagsObj.vars = flags.vars;
    if (flags.defer) flagsObj.defer = true;
    execute(command, selector || undefined, Object.keys(flagsObj).length > 0 ? flagsObj : undefined);
  };

  const handleDownloadArtifact = async (runId: string, artifact: string) => {
    try {
      const blob = await runsApi.getArtifact(projectId, runId, artifact);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = artifact;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to download artifact');
    }
  };

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Run Center</Typography>

      <Grid container spacing={3}>
        {/* Command Builder */}
        <Grid item xs={12} md={5}>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle2" gutterBottom>Command</Typography>
            <FormControl fullWidth size="small" sx={{ mb: 2 }}>
              <InputLabel>dbt command</InputLabel>
              <Select value={command} label="dbt command" onChange={(e) => setCommand(e.target.value)}>
                {COMMANDS.map((c) => <MenuItem key={c} value={c}>{`dbt ${c}`}</MenuItem>)}
              </Select>
            </FormControl>

            <SelectorBuilder value={selector} onChange={setSelector} />

            <Box sx={{ mt: 2 }}>
              <Typography variant="subtitle2" gutterBottom>Flags</Typography>
              <Grid container spacing={1}>
                <Grid item xs={6}>
                  <FormControlLabel control={<Checkbox checked={flags.full_refresh} onChange={(e) => setFlags({ ...flags, full_refresh: e.target.checked })} size="small" />} label="Full Refresh" />
                </Grid>
                <Grid item xs={6}>
                  <FormControlLabel control={<Checkbox checked={flags.fail_fast} onChange={(e) => setFlags({ ...flags, fail_fast: e.target.checked })} size="small" />} label="Fail Fast" />
                </Grid>
                <Grid item xs={6}>
                  <FormControlLabel control={<Checkbox checked={flags.defer} onChange={(e) => setFlags({ ...flags, defer: e.target.checked })} size="small" />} label="Defer" />
                </Grid>
                <Grid item xs={6}>
                  <TextField size="small" label="Threads" type="number" value={flags.threads} onChange={(e) => setFlags({ ...flags, threads: e.target.value })} fullWidth />
                </Grid>
                <Grid item xs={6}>
                  <TextField size="small" label="Target" value={flags.target} onChange={(e) => setFlags({ ...flags, target: e.target.value })} fullWidth />
                </Grid>
                <Grid item xs={6}>
                  <TextField size="small" label="Vars (JSON)" value={flags.vars} onChange={(e) => setFlags({ ...flags, vars: e.target.value })} fullWidth />
                </Grid>
              </Grid>
            </Box>

            <Divider sx={{ my: 2 }} />

            <Box sx={{ bgcolor: 'action.hover', p: 1.5, borderRadius: 1, mb: 2, fontFamily: 'monospace', fontSize: '13px' }}>
              $ {buildCommandPreview()}
            </Box>

            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="contained"
                startIcon={isStarting ? <CircularProgress size={16} color="inherit" /> : <PlayArrowIcon />}
                onClick={handleExecute}
                disabled={isRunning || isStarting}
                fullWidth
              >
                Execute
              </Button>
              {isRunning && activeRun && (
                <Button variant="outlined" color="error" startIcon={<StopIcon />} onClick={() => cancel(activeRun.id)}>
                  Stop
                </Button>
              )}
            </Box>
          </Paper>
        </Grid>

        {/* Output & History */}
        <Grid item xs={12} md={7}>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="subtitle2">
                {isRunning ? 'Live Output' : 'Output'}
              </Typography>
              {isRunning && <Chip label="Running" color="info" size="small" icon={<CircularProgress size={12} />} />}
            </Box>
            <LogStream logs={logs} maxHeight="300px" onClear={clearLogs} />
          </Paper>

          {/* Run History */}
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle2" gutterBottom>Run History</Typography>
            {!runs || runs.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No runs yet</Typography>
            ) : (
              <TableContainer sx={{ maxHeight: 300 }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Command</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Duration</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Time</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {runs.slice(0, 20).map((run) => (
                      <TableRow key={run.id}>
                        <TableCell><StatusBadge status={run.status} /></TableCell>
                        <TableCell sx={{ fontFamily: 'monospace', fontSize: '12px' }}>{run.command}</TableCell>
                        <TableCell>{run.duration ? `${run.duration.toFixed(1)}s` : '-'}</TableCell>
                        <TableCell>{run.started_at ? formatDistanceToNow(new Date(run.started_at), { addSuffix: true }) : '-'}</TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', gap: 0.5 }}>
                            {run.status === 'error' && (
                              <IconButton size="small" title="Retry" onClick={() => execute(run.command)}>
                                <ReplayIcon fontSize="small" />
                              </IconButton>
                            )}
                            {run.artifacts && run.artifacts.length > 0 && (
                              <IconButton size="small" title="Download Artifacts" onClick={() => handleDownloadArtifact(run.id, 'run_results.json')}>
                                <DownloadIcon fontSize="small" />
                              </IconButton>
                            )}
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default RunCenter;
