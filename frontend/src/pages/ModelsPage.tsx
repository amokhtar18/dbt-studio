import React, { useState } from 'react';
import {
  Box, Typography, Paper, Tabs, Tab, Button, CircularProgress, Grid, Chip,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import CompileIcon from '@mui/icons-material/Code';
import BugReportIcon from '@mui/icons-material/BugReport';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { modelsApi } from '@/api/models';
import { useProject } from '@/hooks/useProject';
import { useDbt } from '@/hooks/useDbt';
import SqlEditor from '@/components/shared/SqlEditor';
import YamlEditor from '@/components/shared/YamlEditor';
import FileTree from '@/components/shared/FileTree';
import DagGraph from '@/components/shared/DagGraph';
import DataGrid from '@/components/shared/DataGrid';
import ResourceForm from '@/components/shared/ResourceForm';
import EmptyState from '@/components/shared/EmptyState';
import ModelWizard from '@/components/shared/ModelWizard';
import toast from 'react-hot-toast';
import { FileNode, Model } from '@/types';

const CONFIG_SCHEMA = [
  { name: 'materialization', label: 'Materialization', type: 'select' as const, options: [
    { value: 'view', label: 'View' },
    { value: 'table', label: 'Table' },
    { value: 'incremental', label: 'Incremental' },
    { value: 'ephemeral', label: 'Ephemeral' },
  ]},
  { name: 'schema', label: 'Schema', type: 'text' as const },
  { name: 'database', label: 'Database', type: 'text' as const },
  { name: 'tags', label: 'Tags', type: 'tags' as const },
  { name: 'description', label: 'Description', type: 'textarea' as const },
  { name: 'enabled', label: 'Enabled', type: 'boolean' as const },
];

const ModelsPage: React.FC = () => {
  const { modelId } = useParams<{ modelId: string }>();
  const { projectId } = useProject();
  const { execute } = useDbt({ projectId });
  const queryClient = useQueryClient();

  const [selectedFile, setSelectedFile] = useState<string | null>(modelId || null);
  const [activeTab, setActiveTab] = useState(0);
  const [sql, setSql] = useState('');
  const [yamlContent, setYamlContent] = useState('');
  const [configValues, setConfigValues] = useState<Record<string, unknown>>({});
  const [wizardOpen, setWizardOpen] = useState(false);

  const { data: fileTree, isLoading: treeLoading } = useQuery({
    queryKey: ['model-tree', projectId],
    queryFn: () => modelsApi.getFileTree(projectId),
    enabled: !!projectId,
  });

  const { data: model, isLoading: modelLoading } = useQuery({
    queryKey: ['model', projectId, selectedFile],
    queryFn: () => modelsApi.get(projectId, selectedFile!),
    enabled: !!projectId && !!selectedFile,
  });

  const { data: lineage } = useQuery({
    queryKey: ['model-lineage', projectId, selectedFile],
    queryFn: () => modelsApi.getLineage(projectId, selectedFile!),
    enabled: !!projectId && !!selectedFile && activeTab === 3,
  });

  const { data: columns } = useQuery({
    queryKey: ['model-columns', projectId, selectedFile],
    queryFn: () => modelsApi.getColumns(projectId, selectedFile!),
    enabled: !!projectId && !!selectedFile && activeTab === 4,
  });

  React.useEffect(() => {
    if (model) {
      setSql(model.raw_sql || '');
      setConfigValues({
        materialization: model.materialization,
        schema: model.schema,
        database: model.database,
        tags: model.tags,
        description: model.description,
      });
    }
  }, [model]);

  const saveSqlMutation = useMutation({
    mutationFn: () => modelsApi.updateSql(projectId, selectedFile!, sql),
    onSuccess: () => { toast.success('SQL saved'); queryClient.invalidateQueries({ queryKey: ['model', projectId, selectedFile] }); },
    onError: () => toast.error('Failed to save'),
  });

  const saveConfigMutation = useMutation({
    mutationFn: () => modelsApi.updateConfig(projectId, selectedFile!, configValues),
    onSuccess: () => { toast.success('Config saved'); queryClient.invalidateQueries({ queryKey: ['model', projectId, selectedFile] }); },
    onError: () => toast.error('Failed to save config'),
  });

  const saveSchemaMutation = useMutation({
    mutationFn: () => modelsApi.updateSchema(projectId, selectedFile!, yamlContent),
    onSuccess: () => toast.success('Schema saved'),
    onError: () => toast.error('Failed to save schema'),
  });

  const previewMutation = useMutation({
    mutationFn: () => modelsApi.preview(projectId, selectedFile!),
  });

  const compileMutation = useMutation({
    mutationFn: () => modelsApi.compile(projectId, selectedFile!),
    onSuccess: (compiled) => toast.success(`Compiled: ${compiled.substring(0, 100)}...`),
    onError: () => toast.error('Compile failed'),
  });

  const handleFileSelect = (node: FileNode) => {
    if (node.type === 'file') {
      setSelectedFile(node.name.replace('.sql', ''));
      setActiveTab(0);
    }
  };

  const { data: schemaData } = useQuery({
    queryKey: ['model-schema', projectId, selectedFile],
    queryFn: () => modelsApi.getSchema(projectId, selectedFile!),
    enabled: !!projectId && !!selectedFile && activeTab === 2,
  });

  React.useEffect(() => {
    if (schemaData) setYamlContent(schemaData);
  }, [schemaData]);

  return (
    <Box sx={{ display: 'flex', height: 'calc(100vh - 120px)' }}>
      {/* File Tree Panel */}
      <Paper variant="outlined" sx={{ width: 260, flexShrink: 0, overflow: 'auto', mr: 2 }}>
        <Box sx={{ p: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle2" sx={{ px: 1, py: 0.5, color: 'text.secondary' }}>Models</Typography>
          <Button size="small" startIcon={<AutoFixHighIcon />} onClick={() => setWizardOpen(true)}
            sx={{ textTransform: 'none', fontSize: 12 }}>
            Create Model
          </Button>
        </Box>
        {treeLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={24} /></Box>
        ) : fileTree ? (
          <FileTree nodes={fileTree} onSelect={handleFileSelect} selectedPath={selectedFile || undefined} />
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ px: 2 }}>No models found</Typography>
        )}
      </Paper>

      {/* Detail Panel */}
      <Box sx={{ flexGrow: 1, overflow: 'auto' }}>
        {!selectedFile ? (
          <EmptyState title="Select a Model" description="Choose a model from the file tree to view and edit." />
        ) : modelLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>
        ) : (
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Box>
                <Typography variant="h5">{model?.name || selectedFile}</Typography>
                {model && <Chip label={model.materialization} size="small" sx={{ mt: 0.5 }} />}
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button size="small" variant="outlined" startIcon={<SaveIcon />} onClick={() => saveSqlMutation.mutate()}>Save</Button>
                <Button size="small" variant="outlined" startIcon={<CompileIcon />} onClick={() => compileMutation.mutate()}>Compile</Button>
                <Button size="small" variant="contained" startIcon={<PlayArrowIcon />} onClick={() => execute('run', `--select ${selectedFile}`)}>Run</Button>
                <Button size="small" variant="outlined" startIcon={<BugReportIcon />} onClick={() => execute('test', `--select ${selectedFile}`)}>Test</Button>
              </Box>
            </Box>

            <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
              <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)}>
                <Tab label="SQL" />
                <Tab label="Config" />
                <Tab label="Schema" />
                <Tab label="Lineage" />
                <Tab label="Columns" />
                <Tab label="Preview" />
              </Tabs>
            </Box>

            <Box sx={{ mt: 2 }}>
              {activeTab === 0 && (
                <SqlEditor value={sql} onChange={setSql} height="500px" />
              )}
              {activeTab === 1 && (
                <Box sx={{ maxWidth: 600 }}>
                  <ResourceForm
                    schema={CONFIG_SCHEMA}
                    values={configValues}
                    onChange={setConfigValues}
                    onSubmit={() => saveConfigMutation.mutate()}
                    submitLabel="Save Config"
                  />
                </Box>
              )}
              {activeTab === 2 && (
                <Box>
                  <YamlEditor value={yamlContent} onChange={setYamlContent} height="400px" />
                  <Button variant="contained" sx={{ mt: 1 }} onClick={() => saveSchemaMutation.mutate()}>Save Schema</Button>
                </Box>
              )}
              {activeTab === 3 && lineage && (
                <DagGraph nodes={lineage.nodes} edges={lineage.edges} height="400px" />
              )}
              {activeTab === 4 && (
                <TableContainer component={Paper} variant="outlined">
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 600 }}>Column</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Type</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>Description</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {(columns || model?.columns || []).map((col) => (
                        <TableRow key={col.name}>
                          <TableCell sx={{ fontFamily: 'monospace' }}>{col.name}</TableCell>
                          <TableCell>{col.data_type || '-'}</TableCell>
                          <TableCell>{col.description || '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
              {activeTab === 5 && (
                <Box>
                  <Button
                    variant="contained"
                    onClick={() => previewMutation.mutate()}
                    disabled={previewMutation.isPending}
                    sx={{ mb: 2 }}
                  >
                    {previewMutation.isPending ? <CircularProgress size={20} /> : 'Preview Data'}
                  </Button>
                  {previewMutation.data && (
                    <DataGrid
                      columns={previewMutation.data.columns.map((c) => ({ field: c, headerName: c }))}
                      rows={previewMutation.data.rows}
                      height="400px"
                    />
                  )}
                </Box>
              )}
            </Box>
          </Box>
        )}
      </Box>

      <ModelWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        projectId={projectId}
        onCreated={() => queryClient.invalidateQueries({ queryKey: ['model-tree', projectId] })}
      />
    </Box>
  );
};

export default ModelsPage;
