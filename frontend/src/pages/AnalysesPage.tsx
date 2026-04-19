import React, { useState } from 'react';
import { Box, Typography, Paper, Button, Grid, CircularProgress } from '@mui/material';
import CompileIcon from '@mui/icons-material/Code';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { modelsApi } from '@/api/models';
import SqlEditor from '@/components/shared/SqlEditor';
import FileTree from '@/components/shared/FileTree';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';
import { FileNode } from '@/types';

const AnalysesPage: React.FC = () => {
  const { projectId } = useProject();
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [sql, setSql] = useState('');
  const [compiledSql, setCompiledSql] = useState('');

  const { data: fileTree, isLoading } = useQuery({
    queryKey: ['analyses-tree', projectId],
    queryFn: () => modelsApi.getFileTree(projectId),
    enabled: !!projectId,
  });

  const compileMutation = useMutation({
    mutationFn: () => modelsApi.compile(projectId, selectedFile!),
    onSuccess: (compiled) => {
      setCompiledSql(compiled);
      toast.success('Compiled successfully');
    },
    onError: () => toast.error('Compile failed'),
  });

  const handleFileSelect = (node: FileNode) => {
    if (node.type === 'file') {
      setSelectedFile(node.name.replace('.sql', ''));
      setSql('-- Analysis SQL loaded from ' + node.path);
      setCompiledSql('');
    }
  };

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Analyses</Typography>

      <Grid container spacing={2} sx={{ height: 'calc(100vh - 200px)' }}>
        <Grid item xs={12} md={3}>
          <Paper variant="outlined" sx={{ height: '100%', overflow: 'auto' }}>
            {fileTree ? (
              <FileTree nodes={fileTree} onSelect={handleFileSelect} selectedPath={selectedFile || undefined} />
            ) : (
              <Box sx={{ p: 2 }}><Typography variant="body2" color="text.secondary">No analyses</Typography></Box>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} md={9}>
          {selectedFile ? (
            <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="h6">{selectedFile}</Typography>
                <Button variant="contained" startIcon={<CompileIcon />} onClick={() => compileMutation.mutate()} disabled={compileMutation.isPending}>
                  Compile
                </Button>
              </Box>
              <Box sx={{ flexGrow: 1, display: 'flex', gap: 2 }}>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="caption" color="text.secondary">Source SQL</Typography>
                  <SqlEditor value={sql} onChange={setSql} height="calc(100vh - 320px)" />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="caption" color="text.secondary">Compiled SQL</Typography>
                  <SqlEditor value={compiledSql} readOnly height="calc(100vh - 320px)" />
                </Box>
              </Box>
            </Box>
          ) : (
            <EmptyState title="Select an Analysis" description="Choose an analysis file to view and compile." />
          )}
        </Grid>
      </Grid>
    </Box>
  );
};

export default AnalysesPage;
