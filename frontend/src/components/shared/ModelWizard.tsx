import React, { useState, useCallback } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Typography,
  Stepper, Step, StepLabel, TextField, Grid, FormControl, InputLabel, Select,
  MenuItem, Checkbox, CircularProgress, Alert, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Chip, IconButton, Divider,
  FormControlLabel, Accordion, AccordionSummary, AccordionDetails,
  SelectChangeEvent,
} from '@mui/material';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DeleteIcon from '@mui/icons-material/Delete';
import StorageIcon from '@mui/icons-material/Storage';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import { connectionsApi, ConnectionConfig, ColumnInfo } from '@/api/connections';
import toast from 'react-hot-toast';

const DB_TYPES = [
  { value: 'oracle', label: 'Oracle Database' },
  { value: 'clickhouse', label: 'ClickHouse' },
  { value: 'sqlserver', label: 'SQL Server' },
  { value: 'postgres', label: 'PostgreSQL' },
];

const DEFAULT_PORTS: Record<string, number> = {
  oracle: 1521, clickhouse: 9000, sqlserver: 1433, postgres: 5432,
};

const MATERIALIZATIONS = ['view', 'table', 'incremental', 'ephemeral'];

const STEPS = ['Connect to DB', 'Select Tables & Columns', 'Configure Model', 'Review & Create'];

interface TableConfig {
  table: string;
  alias: string;
  columns: string[];
  allColumns: ColumnInfo[];
  filter: string;
}

interface ModelWizardProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  onCreated: () => void;
}

const ModelWizard: React.FC<ModelWizardProps> = ({ open, onClose, projectId, onCreated }) => {
  const [activeStep, setActiveStep] = useState(0);

  // Connection state
  const [dbType, setDbType] = useState('');
  const [host, setHost] = useState('localhost');
  const [port, setPort] = useState('');
  const [database, setDatabase] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [schema, setSchema] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [oracleMode, setOracleMode] = useState<'thin' | 'thick'>('thin');
  const [oracleClientPath, setOracleClientPath] = useState('');
  const [connStatus, setConnStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [connMessage, setConnMessage] = useState('');
  const [schemas, setSchemas] = useState<string[]>([]);
  const [tables, setTables] = useState<string[]>([]);
  const [loadingSchemas, setLoadingSchemas] = useState(false);
  const [loadingTables, setLoadingTables] = useState(false);

  // Table selection state
  const [selectedTableConfigs, setSelectedTableConfigs] = useState<TableConfig[]>([]);
  const [loadingColumns, setLoadingColumns] = useState<string | null>(null);

  // Model config state
  const [modelName, setModelName] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [materialization, setMaterialization] = useState('view');
  const [joinType, setJoinType] = useState('none');
  const [joinOn, setJoinOn] = useState('');
  const [subfolder, setSubfolder] = useState('');
  const [createSourceYaml, setCreateSourceYaml] = useState(true);

  // Result
  const [creating, setCreating] = useState(false);
  const [previewSql, setPreviewSql] = useState('');

  const buildConfig = useCallback((): ConnectionConfig => ({
    db_type: dbType,
    host,
    port: port ? parseInt(port) : undefined,
    database,
    username,
    password,
    schema,
    service_name: serviceName,
    oracle_mode: oracleMode,
    oracle_client_path: oracleClientPath,
  }), [dbType, host, port, database, username, password, schema, serviceName, oracleMode, oracleClientPath]);

  const handleTestConnection = async () => {
    setConnStatus('testing');
    try {
      const result = await connectionsApi.test(projectId, buildConfig());
      setConnStatus(result.success ? 'success' : 'error');
      setConnMessage(result.message);
      if (result.success) {
        setLoadingSchemas(true);
        try {
          const s = await connectionsApi.getSchemas(projectId, buildConfig());
          setSchemas(s);
        } catch { /* optional */ }
        setLoadingSchemas(false);
      }
    } catch (err: unknown) {
      setConnStatus('error');
      setConnMessage(err instanceof Error ? err.message : 'Connection failed');
    }
  };

  const handleLoadTables = async (s?: string) => {
    setLoadingTables(true);
    try {
      const config = { ...buildConfig(), schema: s || schema };
      const t = await connectionsApi.getTables(projectId, config);
      setTables(t);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load tables');
    }
    setLoadingTables(false);
  };

  const handleSchemaChange = (e: SelectChangeEvent<string>) => {
    const val = e.target.value;
    setSchema(val);
    handleLoadTables(val);
  };

  const handleToggleTable = async (tableName: string) => {
    const existing = selectedTableConfigs.find((t) => t.table === tableName);
    if (existing) {
      setSelectedTableConfigs((prev) => prev.filter((t) => t.table !== tableName));
    } else {
      setLoadingColumns(tableName);
      try {
        const config = { ...buildConfig(), table: tableName, schema };
        const cols = await connectionsApi.getColumns(projectId, config);
        setSelectedTableConfigs((prev) => [
          ...prev,
          { table: tableName, alias: tableName.toLowerCase(), columns: cols.map((c) => c.name), allColumns: cols, filter: '' },
        ]);
      } catch {
        toast.error(`Failed to load columns for ${tableName}`);
      }
      setLoadingColumns(null);
    }
  };

  const handleToggleColumn = (tableIdx: number, colName: string) => {
    setSelectedTableConfigs((prev) => {
      const updated = [...prev];
      const tc = { ...updated[tableIdx] };
      tc.columns = tc.columns.includes(colName) ? tc.columns.filter((c) => c !== colName) : [...tc.columns, colName];
      updated[tableIdx] = tc;
      return updated;
    });
  };

  const handleRemoveTable = (tableIdx: number) => {
    setSelectedTableConfigs((prev) => prev.filter((_, i) => i !== tableIdx));
  };

  const handleUpdateTableConfig = (tableIdx: number, field: string, value: string) => {
    setSelectedTableConfigs((prev) => {
      const updated = [...prev];
      updated[tableIdx] = { ...updated[tableIdx], [field]: value };
      return updated;
    });
  };

  const generatePreviewSql = () => {
    const lines: string[] = [];
    lines.push('{{');
    lines.push(`  config(`);
    lines.push(`    materialized='${materialization}'`);
    lines.push('  )');
    lines.push('}}');
    lines.push('');

    selectedTableConfigs.forEach((tc, i) => {
      const colList = tc.columns.length > 0 ? tc.columns.join(',\n        ') : '*';
      const srcRef = `{{ source('${sourceName}', '${tc.table.toLowerCase()}') }}`;
      const cteSql = `    select\n        ${colList}\n    from ${srcRef}${tc.filter ? `\n    where ${tc.filter}` : ''}`;
      if (i === 0) {
        lines.push(`with ${tc.alias} as (`);
      } else {
        lines.push('),');
        lines.push('');
        lines.push(`${tc.alias} as (`);
      }
      lines.push(cteSql);
    });

    if (selectedTableConfigs.length > 0) {
      lines.push(')');
      lines.push('');
    }

    if (selectedTableConfigs.length === 1) {
      lines.push(`select * from ${selectedTableConfigs[0].alias}`);
    } else if (selectedTableConfigs.length > 1 && joinType !== 'none' && joinOn) {
      lines.push('select *');
      lines.push(`from ${selectedTableConfigs[0].alias}`);
      selectedTableConfigs.slice(1).forEach((tc) => {
        lines.push(`${joinType} join ${tc.alias} on ${joinOn}`);
      });
    } else if (selectedTableConfigs.length > 1) {
      lines.push(`select * from ${selectedTableConfigs[0].alias}`);
    }

    setPreviewSql(lines.join('\n') + '\n');
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      // Optionally create source YAML first
      if (createSourceYaml) {
        await connectionsApi.createSource(projectId, {
          ...buildConfig(),
          source_name: sourceName,
          tables: selectedTableConfigs.map((t) => t.table),
        });
      }
      // Generate the model
      await connectionsApi.generateModel(projectId, {
        ...buildConfig(),
        source_name: sourceName,
        model_name: modelName,
        tables: selectedTableConfigs.map((tc) => ({
          table: tc.table,
          alias: tc.alias,
          columns: tc.columns,
          filter: tc.filter,
        })),
        join_type: joinType,
        join_on: joinOn,
        materialization,
        subfolder,
      });
      toast.success(`Model "${modelName}" created`);
      onCreated();
      handleClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to create model');
    }
    setCreating(false);
  };

  const handleClose = () => {
    setActiveStep(0);
    setDbType('');
    setHost('localhost');
    setPort('');
    setDatabase('');
    setUsername('');
    setPassword('');
    setSchema('');
    setServiceName('');
    setOracleMode('thin');
    setOracleClientPath('');
    setConnStatus('idle');
    setConnMessage('');
    setSchemas([]);
    setTables([]);
    setSelectedTableConfigs([]);
    setModelName('');
    setSourceName('');
    setMaterialization('view');
    setJoinType('none');
    setJoinOn('');
    setSubfolder('');
    setCreateSourceYaml(true);
    setPreviewSql('');
    onClose();
  };

  const canProceed = () => {
    switch (activeStep) {
      case 0: return connStatus === 'success';
      case 1: return selectedTableConfigs.length > 0 && selectedTableConfigs.every((t) => t.columns.length > 0);
      case 2: return !!modelName && !!sourceName;
      case 3: return true;
      default: return false;
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AutoFixHighIcon color="primary" />
          No-Code Model Wizard
        </Box>
      </DialogTitle>
      <DialogContent>
        <Stepper activeStep={activeStep} sx={{ mt: 1, mb: 3 }}>
          {STEPS.map((label) => (
            <Step key={label}><StepLabel>{label}</StepLabel></Step>
          ))}
        </Stepper>

        {/* Step 0 - Connect */}
        {activeStep === 0 && (
          <Box>
            <Typography variant="subtitle1" gutterBottom>Database Connection</Typography>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <FormControl fullWidth size="small">
                  <InputLabel>Database Type</InputLabel>
                  <Select value={dbType} label="Database Type"
                    onChange={(e) => { setDbType(e.target.value); setPort(String(DEFAULT_PORTS[e.target.value] || '')); }}>
                    {DB_TYPES.map((d) => <MenuItem key={d.value} value={d.value}>{d.label}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              {dbType && (
                <>
                  <Grid item xs={8}>
                    <TextField fullWidth size="small" label="Host" value={host} onChange={(e) => setHost(e.target.value)} />
                  </Grid>
                  <Grid item xs={4}>
                    <TextField fullWidth size="small" label="Port" value={port} type="number" onChange={(e) => setPort(e.target.value)} />
                  </Grid>
                  <Grid item xs={6}>
                    <TextField fullWidth size="small" label="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
                  </Grid>
                  <Grid item xs={6}>
                    <TextField fullWidth size="small" label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField fullWidth size="small" label="Database" value={database} onChange={(e) => setDatabase(e.target.value)} />
                  </Grid>
                  {dbType === 'oracle' && (
                    <>
                      <Grid item xs={12}>
                        <TextField fullWidth size="small" label="Service Name" value={serviceName} onChange={(e) => setServiceName(e.target.value)} />
                      </Grid>
                      <Grid item xs={6}>
                        <FormControl fullWidth size="small">
                          <InputLabel>Oracle Mode</InputLabel>
                          <Select value={oracleMode} label="Oracle Mode"
                            onChange={(e) => setOracleMode(e.target.value as 'thin' | 'thick')}>
                            <MenuItem value="thin">Thin</MenuItem>
                            <MenuItem value="thick">Thick</MenuItem>
                          </Select>
                        </FormControl>
                      </Grid>
                      {oracleMode === 'thick' && (
                        <Grid item xs={6}>
                          <TextField fullWidth size="small" label="Oracle Client Path" value={oracleClientPath} onChange={(e) => setOracleClientPath(e.target.value)} />
                        </Grid>
                      )}
                    </>
                  )}
                  <Grid item xs={12}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Button variant="contained" onClick={handleTestConnection} disabled={connStatus === 'testing' || !host || !username}>
                        {connStatus === 'testing' ? <CircularProgress size={20} sx={{ mr: 1 }} /> : null}
                        Test Connection
                      </Button>
                      {connStatus === 'success' && <CheckCircleIcon color="success" />}
                      {connStatus === 'error' && <ErrorIcon color="error" />}
                    </Box>
                    {connMessage && (
                      <Alert severity={connStatus === 'success' ? 'success' : 'error'} sx={{ mt: 1 }}>
                        {connMessage}
                      </Alert>
                    )}
                  </Grid>
                  {connStatus === 'success' && (
                    <>
                      <Grid item xs={6}>
                        <FormControl fullWidth size="small">
                          <InputLabel>Schema</InputLabel>
                          <Select value={schema} label="Schema" onChange={handleSchemaChange}>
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
                      {tables.length > 0 && (
                        <Grid item xs={12}>
                          <Typography variant="body2" color="text.secondary">{tables.length} tables available</Typography>
                        </Grid>
                      )}
                    </>
                  )}
                </>
              )}
            </Grid>
          </Box>
        )}

        {/* Step 1 - Select Tables & Columns */}
        {activeStep === 1 && (
          <Box>
            <Typography variant="subtitle1" gutterBottom>Select Tables & Columns</Typography>
            {tables.length === 0 ? (
              <Alert severity="info">No tables loaded. Go back and load tables from a schema.</Alert>
            ) : (
              <Grid container spacing={2}>
                <Grid item xs={5}>
                  <Typography variant="subtitle2" gutterBottom>Available Tables</Typography>
                  <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 400 }}>
                    <Table size="small" stickyHeader>
                      <TableHead>
                        <TableRow>
                          <TableCell padding="checkbox" />
                          <TableCell>Table</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {tables.map((t) => (
                          <TableRow key={t} hover sx={{ cursor: 'pointer' }} onClick={() => handleToggleTable(t)}>
                            <TableCell padding="checkbox">
                              {loadingColumns === t ? (
                                <CircularProgress size={16} />
                              ) : (
                                <Checkbox checked={selectedTableConfigs.some((tc) => tc.table === t)} size="small" />
                              )}
                            </TableCell>
                            <TableCell>{t}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Grid>
                <Grid item xs={7}>
                  <Typography variant="subtitle2" gutterBottom>Selected Tables ({selectedTableConfigs.length})</Typography>
                  {selectedTableConfigs.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">Select tables from the left panel</Typography>
                  ) : (
                    selectedTableConfigs.map((tc, idx) => (
                      <Accordion key={tc.table} defaultExpanded={idx === 0}>
                        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}>
                            <Typography variant="subtitle2">{tc.table}</Typography>
                            <Chip label={`${tc.columns.length}/${tc.allColumns.length} cols`} size="small" />
                            <Box sx={{ flexGrow: 1 }} />
                            <IconButton size="small" onClick={(e) => { e.stopPropagation(); handleRemoveTable(idx); }}>
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        </AccordionSummary>
                        <AccordionDetails>
                          <TextField size="small" label="Alias (CTE name)" value={tc.alias} fullWidth
                            onChange={(e) => handleUpdateTableConfig(idx, 'alias', e.target.value)}
                            sx={{ mb: 1 }} />
                          <TextField size="small" label="WHERE filter (optional)" value={tc.filter} fullWidth
                            onChange={(e) => handleUpdateTableConfig(idx, 'filter', e.target.value)}
                            sx={{ mb: 1 }} placeholder="e.g. status = 'active'" />
                          <Divider sx={{ my: 1 }} />
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, maxHeight: 200, overflow: 'auto' }}>
                            {tc.allColumns.map((col) => (
                              <FormControlLabel key={col.name} sx={{ mr: 0 }} control={
                                <Checkbox size="small" checked={tc.columns.includes(col.name)}
                                  onChange={() => handleToggleColumn(idx, col.name)} />
                              } label={
                                <Typography variant="caption">{col.name} <span style={{ color: '#999' }}>({col.data_type})</span></Typography>
                              } />
                            ))}
                          </Box>
                        </AccordionDetails>
                      </Accordion>
                    ))
                  )}
                </Grid>
              </Grid>
            )}
          </Box>
        )}

        {/* Step 2 - Configure Model */}
        {activeStep === 2 && (
          <Box>
            <Typography variant="subtitle1" gutterBottom>Model Configuration</Typography>
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <TextField fullWidth size="small" label="Model Name" value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  helperText="Will create models/<name>.sql" />
              </Grid>
              <Grid item xs={6}>
                <TextField fullWidth size="small" label="Source Name" value={sourceName}
                  onChange={(e) => setSourceName(e.target.value)}
                  helperText="dbt source() reference name" />
              </Grid>
              <Grid item xs={6}>
                <FormControl fullWidth size="small">
                  <InputLabel>Materialization</InputLabel>
                  <Select value={materialization} label="Materialization"
                    onChange={(e) => setMaterialization(e.target.value)}>
                    {MATERIALIZATIONS.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={6}>
                <TextField fullWidth size="small" label="Subfolder (optional)" value={subfolder}
                  onChange={(e) => setSubfolder(e.target.value)}
                  helperText="e.g. staging, marts" />
              </Grid>
              {selectedTableConfigs.length > 1 && (
                <>
                  <Grid item xs={12}><Divider><Chip label="Join Configuration" size="small" /></Divider></Grid>
                  <Grid item xs={4}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Join Type</InputLabel>
                      <Select value={joinType} label="Join Type"
                        onChange={(e) => setJoinType(e.target.value)}>
                        <MenuItem value="none">No Join (first table only)</MenuItem>
                        <MenuItem value="inner">INNER JOIN</MenuItem>
                        <MenuItem value="left">LEFT JOIN</MenuItem>
                        <MenuItem value="right">RIGHT JOIN</MenuItem>
                        <MenuItem value="full">FULL OUTER JOIN</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={8}>
                    <TextField fullWidth size="small" label="Join Condition" value={joinOn}
                      onChange={(e) => setJoinOn(e.target.value)}
                      placeholder={`e.g. ${selectedTableConfigs[0]?.alias}.id = ${selectedTableConfigs[1]?.alias}.${selectedTableConfigs[0]?.alias}_id`}
                      disabled={joinType === 'none'} />
                  </Grid>
                </>
              )}
              <Grid item xs={12}>
                <FormControlLabel control={
                  <Checkbox checked={createSourceYaml} onChange={(e) => setCreateSourceYaml(e.target.checked)} />
                } label="Also create/update _sources.yml with table & column definitions" />
              </Grid>
            </Grid>
          </Box>
        )}

        {/* Step 3 - Review */}
        {activeStep === 3 && (
          <Box>
            <Typography variant="subtitle1" gutterBottom>Review Generated Model</Typography>
            <Grid container spacing={2} sx={{ mb: 2 }}>
              <Grid item xs={6}>
                <Typography variant="body2"><strong>Model:</strong> {modelName}</Typography>
                <Typography variant="body2"><strong>Source:</strong> {sourceName}</Typography>
                <Typography variant="body2"><strong>Materialization:</strong> {materialization}</Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="body2"><strong>Tables:</strong> {selectedTableConfigs.map((t) => t.table).join(', ')}</Typography>
                {joinType !== 'none' && <Typography variant="body2"><strong>Join:</strong> {joinType.toUpperCase()} on {joinOn}</Typography>}
                {subfolder && <Typography variant="body2"><strong>Subfolder:</strong> {subfolder}</Typography>}
              </Grid>
            </Grid>
            <Divider sx={{ my: 1 }} />
            <Typography variant="subtitle2" gutterBottom>Generated SQL Preview</Typography>
            <Paper variant="outlined" sx={{ p: 2, bgcolor: '#f5f5f5', fontFamily: 'monospace', fontSize: 13, whiteSpace: 'pre-wrap', maxHeight: 400, overflow: 'auto' }}>
              {previewSql || 'Click "Generate Preview" to see the SQL'}
            </Paper>
            <Button size="small" variant="outlined" sx={{ mt: 1 }} onClick={generatePreviewSql}>
              Generate Preview
            </Button>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
        {activeStep > 0 && <Button onClick={() => setActiveStep((s) => s - 1)}>Back</Button>}
        {activeStep < STEPS.length - 1 ? (
          <Button variant="contained" onClick={() => {
            if (activeStep === 2) generatePreviewSql();
            setActiveStep((s) => s + 1);
          }} disabled={!canProceed()}>Next</Button>
        ) : (
          <Button variant="contained" onClick={handleCreate} disabled={creating}>
            {creating ? <CircularProgress size={20} sx={{ mr: 1 }} /> : <AutoFixHighIcon sx={{ mr: 1 }} />}
            Create Model
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default ModelWizard;
