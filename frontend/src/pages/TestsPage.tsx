import React, { useState } from 'react';
import {
  Box, Typography, Paper, Tabs, Tab, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, Select, MenuItem, FormControl, InputLabel, Chip,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, CircularProgress,
  Autocomplete,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { testsApi } from '@/api/tests';
import { modelsApi } from '@/api/models';
import { useDbt } from '@/hooks/useDbt';
import SqlEditor from '@/components/shared/SqlEditor';
import StatusBadge from '@/components/shared/StatusBadge';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';

const TEST_TYPES = ['not_null', 'unique', 'accepted_values', 'relationships'];

const TestsPage: React.FC = () => {
  const { projectId } = useProject();
  const { execute } = useDbt({ projectId });
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(0);
  const [addGenericOpen, setAddGenericOpen] = useState(false);
  const [singularSql, setSingularSql] = useState('');
  const [singularName, setSingularName] = useState('');
  const [genericForm, setGenericForm] = useState({ model: '', column: '', test_type: 'not_null', severity: 'ERROR' });

  const { data: tests, isLoading } = useQuery({
    queryKey: ['tests', projectId],
    queryFn: () => testsApi.list(projectId),
    enabled: !!projectId,
  });

  const { data: models } = useQuery({
    queryKey: ['models', projectId],
    queryFn: () => modelsApi.list(projectId),
    enabled: !!projectId,
  });

  const modelNames = (models || []).map((m) => m.name);

  const createGenericMutation = useMutation({
    mutationFn: () => testsApi.createGeneric(projectId, genericForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tests', projectId] });
      setAddGenericOpen(false);
      toast.success('Generic test added');
    },
    onError: () => toast.error('Failed to add test'),
  });

  const createSingularMutation = useMutation({
    mutationFn: () => testsApi.createSingular(projectId, { name: singularName, sql: singularSql }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tests', projectId] });
      setSingularName('');
      setSingularSql('');
      toast.success('Singular test created');
    },
    onError: () => toast.error('Failed to create test'),
  });

  const genericTests = tests?.filter((t) => t.type === 'generic') || [];
  const singularTests = tests?.filter((t) => t.type === 'singular') || [];
  const unitTests = tests?.filter((t) => t.type === 'unit') || [];

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h4">Tests</Typography>
        <Button variant="contained" startIcon={<PlayArrowIcon />} onClick={() => execute('test')}>
          Run All Tests
        </Button>
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
        <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)}>
          <Tab label={`Generic (${genericTests.length})`} />
          <Tab label={`Singular (${singularTests.length})`} />
          <Tab label={`Unit (${unitTests.length})`} />
        </Tabs>
      </Box>

      {activeTab === 0 && (
        <Box>
          <Button startIcon={<AddIcon />} variant="outlined" onClick={() => setAddGenericOpen(true)} sx={{ mb: 2 }}>
            Add Generic Test
          </Button>
          {genericTests.length === 0 ? (
            <EmptyState title="No Generic Tests" description="Add schema tests like not_null, unique, etc." actionLabel="Add Test" onAction={() => setAddGenericOpen(true)} />
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Model</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Column</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Test Type</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Severity</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {genericTests.map((test) => (
                    <TableRow key={test.id}>
                      <TableCell>{test.model || '-'}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace' }}>{test.column || '-'}</TableCell>
                      <TableCell><Chip label={test.test_type} size="small" /></TableCell>
                      <TableCell>{test.severity}</TableCell>
                      <TableCell>{test.status ? <StatusBadge status={test.status} /> : '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      {activeTab === 1 && (
        <Box>
          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle2" gutterBottom>Create Singular Test</Typography>
            <TextField fullWidth size="small" label="Test Name" value={singularName} onChange={(e) => setSingularName(e.target.value)} sx={{ mb: 2 }} />
            <SqlEditor value={singularSql} onChange={setSingularSql} height="200px" />
            <Button variant="contained" sx={{ mt: 1 }} onClick={() => createSingularMutation.mutate()} disabled={!singularName || !singularSql}>
              Create Test
            </Button>
          </Paper>
          {singularTests.length > 0 && (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Path</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {singularTests.map((test) => (
                    <TableRow key={test.id}>
                      <TableCell>{test.name}</TableCell>
                      <TableCell sx={{ fontFamily: 'monospace', fontSize: '12px' }}>{test.path}</TableCell>
                      <TableCell>{test.status ? <StatusBadge status={test.status} /> : '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      {activeTab === 2 && (
        <Box>
          {unitTests.length === 0 ? (
            <EmptyState title="No Unit Tests" description="Unit tests validate individual model logic with mock data." />
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Model</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {unitTests.map((test) => (
                    <TableRow key={test.id}>
                      <TableCell>{test.name}</TableCell>
                      <TableCell>{test.model}</TableCell>
                      <TableCell>{test.status ? <StatusBadge status={test.status} /> : '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      {/* Add Generic Test Dialog */}
      <Dialog open={addGenericOpen} onClose={() => setAddGenericOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add Generic Test</DialogTitle>
        <DialogContent>
          <Autocomplete
            fullWidth
            size="small"
            options={modelNames}
            value={genericForm.model || null}
            onChange={(_, v) => setGenericForm({ ...genericForm, model: v || '' })}
            renderInput={(params) => <TextField {...params} label="Model Name" />}
            sx={{ mt: 1, mb: 2 }}
          />
          <TextField fullWidth size="small" label="Column Name (optional)" value={genericForm.column} onChange={(e) => setGenericForm({ ...genericForm, column: e.target.value })} sx={{ mb: 2 }} />
          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>Test Type</InputLabel>
            <Select value={genericForm.test_type} label="Test Type" onChange={(e) => setGenericForm({ ...genericForm, test_type: e.target.value })}>
              {TEST_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl fullWidth size="small">
            <InputLabel>Severity</InputLabel>
            <Select value={genericForm.severity} label="Severity" onChange={(e) => setGenericForm({ ...genericForm, severity: e.target.value })}>
              <MenuItem value="ERROR">ERROR</MenuItem>
              <MenuItem value="WARN">WARN</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddGenericOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => createGenericMutation.mutate()} disabled={!genericForm.model || !genericForm.test_type}>
            Add Test
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default TestsPage;
