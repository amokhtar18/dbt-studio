import React, { useState, useCallback } from 'react';
import {
  Box, Typography, Paper, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, List, ListItem, ListItemText, ListItemButton, Chip, CircularProgress,
  Accordion, AccordionSummary, AccordionDetails, IconButton, Grid,
  Stepper, Step, StepLabel, MenuItem, Select, FormControl, InputLabel,
  Checkbox, FormControlLabel, Alert, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Divider, FormHelperText, SelectChangeEvent,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import RefreshIcon from '@mui/icons-material/Refresh';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import StorageIcon from '@mui/icons-material/Storage';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { sourcesApi } from '@/api/sources';
import { connectionsApi, ConnectionConfig, ColumnInfo } from '@/api/connections';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';
import { Source } from '@/types';

const DB_TYPES = [
  { value: 'oracle', label: 'Oracle Database' },
  { value: 'clickhouse', label: 'ClickHouse' },
  { value: 'sqlserver', label: 'SQL Server' },
  { value: 'postgres', label: 'PostgreSQL' },
];

const DEFAULT_PORTS: Record<string, number> = {
  oracle: 1521,
  clickhouse: 9000,
  sqlserver: 1433,
  postgres: 5432,
};

const STEPS = ['Database Type', 'Connection Details', 'Test & Browse', 'Select Tables'];

interface ConnForm {
  db_type: string;
  host: string;
  port: string;
  database: string;
  username: string;
  password: string;
  schema: string;
  service_name: string;
  oracle_mode: 'thin' | 'thick';
  oracle_client_path: string;
  source_name: string;
}

const emptyForm: ConnForm = {
  db_type: '',
  host: 'localhost',
  port: '',
  database: '',
  username: '',
  password: '',
  schema: '',
  service_name: '',
  oracle_mode: 'thin',
  oracle_client_path: '',
  source_name: '',
};

const SourcesPage: React.FC = () => {
  const { projectId } = useProject();
  const queryClient = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [selectedSource, setSelectedSource] = useState<Source | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [form, setForm] = useState<ConnForm>({ ...emptyForm });
  const [connStatus, setConnStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [connMessage, setConnMessage] = useState('');
  const [schemas, setSchemas] = useState<string[]>([]);
  const [tables, setTables] = useState<string[]>([]);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);
  const [tableColumns, setTableColumns] = useState<Record<string, ColumnInfo[]>>({});
  const [loadingSchemas, setLoadingSchemas] = useState(false);
  const [loadingTables, setLoadingTables] = useState(false);
  const [loadingColumns, setLoadingColumns] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const { data: sources, isLoading } = useQuery({
    queryKey: ['sources', projectId],
    queryFn: () => sourcesApi.list(projectId),
    enabled: !!projectId,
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

  const buildConfig = useCallback((): ConnectionConfig => ({
    db_type: form.db_type,
    host: form.host,
    port: form.port ? parseInt(form.port) : undefined,
    database: form.database,
    username: form.username,
    password: form.password,
    schema: form.schema,
    service_name: form.service_name,
    oracle_mode: form.oracle_mode,
    oracle_client_path: form.oracle_client_path,
  }), [form]);

  const handleTestConnection = async () => {
    setConnStatus('testing');
    setConnMessage('');
    try {
      const result = await connectionsApi.test(projectId, buildConfig());
      if (result.success) {
        setConnStatus('success');
        setConnMessage(result.message);
        // Auto-load schemas
        setLoadingSchemas(true);
        try {
          const s = await connectionsApi.getSchemas(projectId, buildConfig());
          setSchemas(s);
        } catch {
          // schemas load is optional
        }
        setLoadingSchemas(false);
      } else {
        setConnStatus('error');
        setConnMessage(result.message);
      }
    } catch (err: unknown) {
      setConnStatus('error');
      const msg = err instanceof Error ? err.message : 'Connection failed';
      setConnMessage(msg);
    }
  };

  const handleLoadTables = async (schema?: string) => {
    setLoadingTables(true);
    try {
      const config = { ...buildConfig(), schema: schema || form.schema };
      const t = await connectionsApi.getTables(projectId, config);
      setTables(t);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load tables';
      toast.error(msg);
    }
    setLoadingTables(false);
  };

  const handleLoadColumns = async (tableName: string) => {
    if (tableColumns[tableName]) return;
    setLoadingColumns(tableName);
    try {
      const config = { ...buildConfig(), table: tableName, schema: form.schema };
      const cols = await connectionsApi.getColumns(projectId, config);
      setTableColumns((prev) => ({ ...prev, [tableName]: cols }));
    } catch {
      toast.error(`Failed to load columns for ${tableName}`);
    }
    setLoadingColumns(null);
  };

  const handleToggleTable = (tableName: string) => {
    setSelectedTables((prev) =>
      prev.includes(tableName) ? prev.filter((t) => t !== tableName) : [...prev, tableName]
    );
    handleLoadColumns(tableName);
  };

  const handleCreateSource = async () => {
    if (!form.source_name || selectedTables.length === 0) return;
    setCreating(true);
    try {
      await connectionsApi.createSource(projectId, {
        ...buildConfig(),
        source_name: form.source_name,
        tables: selectedTables,
      });
      queryClient.invalidateQueries({ queryKey: ['sources', projectId] });
      toast.success('Source created from database');
      handleClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create source';
      toast.error(msg);
    }
    setCreating(false);
  };

  const handleClose = () => {
    setAddOpen(false);
    setActiveStep(0);
    setForm({ ...emptyForm });
    setConnStatus('idle');
    setConnMessage('');
    setSchemas([]);
    setTables([]);
    setSelectedTables([]);
    setTableColumns({});
  };

  const handleSchemaChange = (e: SelectChangeEvent<string>) => {
    const schema = e.target.value as string;
    setForm((prev) => ({ ...prev, schema }));
    handleLoadTables(schema);
  };

  const canProceed = () => {
    switch (activeStep) {
      case 0: return !!form.db_type;
      case 1: return !!form.host && !!form.username;
      case 2: return connStatus === 'success';
      case 3: return selectedTables.length > 0 && !!form.source_name;
      default: return false;
    }
  };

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

      {/* ── Add Source Wizard Dialog ─────────────────────────────────── */}
      <Dialog open={addOpen} onClose={handleClose} maxWidth="md" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <StorageIcon />
            Add Source Connection
          </Box>
        </DialogTitle>
        <DialogContent>
          <Stepper activeStep={activeStep} sx={{ mt: 1, mb: 3 }}>
            {STEPS.map((label) => (
              <Step key={label}><StepLabel>{label}</StepLabel></Step>
            ))}
          </Stepper>

          {/* Step 0 - Database Type */}
          {activeStep === 0 && (
            <Box>
              <Typography variant="subtitle1" gutterBottom>Select Database Type</Typography>
              <Grid container spacing={2}>
                {DB_TYPES.map((db) => (
                  <Grid item xs={6} key={db.value}>
                    <Paper
                      variant="outlined"
                      sx={{
                        p: 3,
                        textAlign: 'center',
                        cursor: 'pointer',
                        borderColor: form.db_type === db.value ? 'primary.main' : undefined,
                        borderWidth: form.db_type === db.value ? 2 : 1,
                        '&:hover': { borderColor: 'primary.light' },
                      }}
                      onClick={() => {
                        setForm({
                          ...form,
                          db_type: db.value,
                          port: String(DEFAULT_PORTS[db.value] || ''),
                        });
                      }}
                    >
                      <StorageIcon sx={{ fontSize: 40, mb: 1, color: form.db_type === db.value ? 'primary.main' : 'text.secondary' }} />
                      <Typography variant="subtitle1">{db.label}</Typography>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Box>
          )}

          {/* Step 1 - Connection Details */}
          {activeStep === 1 && (
            <Box>
              <Typography variant="subtitle1" gutterBottom>Connection Details</Typography>
              <Grid container spacing={2}>
                <Grid item xs={8}>
                  <TextField fullWidth size="small" label="Host" value={form.host}
                    onChange={(e) => setForm({ ...form, host: e.target.value })} />
                </Grid>
                <Grid item xs={4}>
                  <TextField fullWidth size="small" label="Port" value={form.port} type="number"
                    onChange={(e) => setForm({ ...form, port: e.target.value })} />
                </Grid>
                <Grid item xs={6}>
                  <TextField fullWidth size="small" label="Username" value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })} />
                </Grid>
                <Grid item xs={6}>
                  <TextField fullWidth size="small" label="Password" type="password" value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })} />
                </Grid>
                <Grid item xs={12}>
                  <TextField fullWidth size="small" label="Database" value={form.database}
                    onChange={(e) => setForm({ ...form, database: e.target.value })}
                    helperText={form.db_type === 'oracle' ? 'SID or Service Name' : ''} />
                </Grid>
                {form.db_type === 'oracle' && (
                  <>
                    <Grid item xs={12}>
                      <TextField fullWidth size="small" label="Service Name (if different from Database)"
                        value={form.service_name}
                        onChange={(e) => setForm({ ...form, service_name: e.target.value })} />
                    </Grid>
                    <Grid item xs={6}>
                      <FormControl fullWidth size="small">
                        <InputLabel>Oracle Mode</InputLabel>
                        <Select value={form.oracle_mode} label="Oracle Mode"
                          onChange={(e) => setForm({ ...form, oracle_mode: e.target.value as 'thin' | 'thick' })}>
                          <MenuItem value="thin">Thin (no client needed)</MenuItem>
                          <MenuItem value="thick">Thick (Oracle Client required)</MenuItem>
                        </Select>
                        <FormHelperText>
                          {form.oracle_mode === 'thin' ? 'Pure Python driver, no Oracle Client install needed' : 'Uses Oracle Client libraries for advanced features'}
                        </FormHelperText>
                      </FormControl>
                    </Grid>
                    {form.oracle_mode === 'thick' && (
                      <Grid item xs={6}>
                        <TextField fullWidth size="small" label="Oracle Client Path (optional)"
                          value={form.oracle_client_path}
                          onChange={(e) => setForm({ ...form, oracle_client_path: e.target.value })}
                          helperText="Path to Oracle Instant Client directory" />
                      </Grid>
                    )}
                  </>
                )}
              </Grid>
            </Box>
          )}

          {/* Step 2 - Test & Browse */}
          {activeStep === 2 && (
            <Box>
              <Typography variant="subtitle1" gutterBottom>Test Connection</Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                <Button variant="contained" onClick={handleTestConnection}
                  disabled={connStatus === 'testing'}>
                  {connStatus === 'testing' ? <CircularProgress size={20} sx={{ mr: 1 }} /> : null}
                  Test Connection
                </Button>
                {connStatus === 'success' && <CheckCircleIcon color="success" />}
                {connStatus === 'error' && <ErrorIcon color="error" />}
              </Box>
              {connMessage && (
                <Alert severity={connStatus === 'success' ? 'success' : 'error'} sx={{ mb: 2 }}>
                  {connMessage}
                </Alert>
              )}

              {connStatus === 'success' && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="subtitle1" gutterBottom>Browse Schema</Typography>
                  <Grid container spacing={2}>
                    <Grid item xs={6}>
                      <FormControl fullWidth size="small">
                        <InputLabel>Schema</InputLabel>
                        <Select value={form.schema} label="Schema" onChange={handleSchemaChange}>
                          {loadingSchemas ? (
                            <MenuItem disabled><CircularProgress size={16} sx={{ mr: 1 }} /> Loading...</MenuItem>
                          ) : schemas.length === 0 ? (
                            <MenuItem disabled>No schemas found</MenuItem>
                          ) : (
                            schemas.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)
                          )}
                        </Select>
                      </FormControl>
                    </Grid>
                    <Grid item xs={6}>
                      <Button variant="outlined" onClick={() => handleLoadTables()} disabled={loadingTables}>
                        {loadingTables ? <CircularProgress size={16} sx={{ mr: 1 }} /> : null}
                        Load Tables
                      </Button>
                    </Grid>
                  </Grid>

                  {tables.length > 0 && (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="body2" color="text.secondary">{tables.length} tables found</Typography>
                    </Box>
                  )}
                </>
              )}
            </Box>
          )}

          {/* Step 3 - Select Tables */}
          {activeStep === 3 && (
            <Box>
              <TextField fullWidth size="small" label="Source Name" value={form.source_name}
                onChange={(e) => setForm({ ...form, source_name: e.target.value })}
                helperText="Name for the dbt source definition"
                sx={{ mb: 2 }} />

              <Typography variant="subtitle1" gutterBottom>Select Tables ({selectedTables.length} selected)</Typography>

              {tables.length === 0 ? (
                <Alert severity="info">No tables loaded. Go back to load tables from a schema.</Alert>
              ) : (
                <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 400 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell padding="checkbox">
                          <Checkbox
                            checked={selectedTables.length === tables.length}
                            indeterminate={selectedTables.length > 0 && selectedTables.length < tables.length}
                            onChange={() => {
                              if (selectedTables.length === tables.length) {
                                setSelectedTables([]);
                              } else {
                                setSelectedTables([...tables]);
                                tables.forEach(handleLoadColumns);
                              }
                            }}
                          />
                        </TableCell>
                        <TableCell>Table Name</TableCell>
                        <TableCell>Columns</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tables.map((table) => (
                        <TableRow key={table} hover>
                          <TableCell padding="checkbox">
                            <Checkbox
                              checked={selectedTables.includes(table)}
                              onChange={() => handleToggleTable(table)}
                            />
                          </TableCell>
                          <TableCell>{table}</TableCell>
                          <TableCell>
                            {loadingColumns === table ? (
                              <CircularProgress size={14} />
                            ) : tableColumns[table] ? (
                              <Chip label={`${tableColumns[table].length} columns`} size="small" variant="outlined" />
                            ) : (
                              <Typography variant="caption" color="text.secondary">-</Typography>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose}>Cancel</Button>
          {activeStep > 0 && (
            <Button onClick={() => setActiveStep((s) => s - 1)}>Back</Button>
          )}
          {activeStep < STEPS.length - 1 ? (
            <Button variant="contained" onClick={() => setActiveStep((s) => s + 1)} disabled={!canProceed()}>
              Next
            </Button>
          ) : (
            <Button variant="contained" onClick={handleCreateSource}
              disabled={!canProceed() || creating}>
              {creating ? <CircularProgress size={20} sx={{ mr: 1 }} /> : null}
              Create Source
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SourcesPage;
