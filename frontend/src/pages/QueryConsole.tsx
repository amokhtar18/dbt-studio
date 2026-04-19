import React, { useState } from 'react';
import {
  Box, Typography, Paper, Button, CircularProgress, Divider,
} from '@mui/material';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import SaveIcon from '@mui/icons-material/Save';
import DownloadIcon from '@mui/icons-material/Download';
import { useMutation } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { settingsApi } from '@/api/settings';
import { modelsApi } from '@/api/models';
import SqlEditor from '@/components/shared/SqlEditor';
import DataGrid from '@/components/shared/DataGrid';
import toast from 'react-hot-toast';
import { QueryResult } from '@/types';

const QueryConsole: React.FC = () => {
  const { projectId } = useProject();
  const [sql, setSql] = useState('SELECT 1 as id, \'hello\' as greeting');
  const [results, setResults] = useState<QueryResult | null>(null);

  const executeMutation = useMutation({
    mutationFn: () => settingsApi.executeQuery(projectId, sql),
    onSuccess: (data) => {
      setResults(data);
      toast.success(`Query executed in ${data.execution_time.toFixed(2)}s — ${data.row_count} rows`);
    },
    onError: (error: Error) => toast.error(`Query failed: ${error.message}`),
  });

  const saveAsModelMutation = useMutation({
    mutationFn: (name: string) => modelsApi.create(projectId, { name, sql }),
    onSuccess: () => toast.success('Saved as model'),
    onError: () => toast.error('Failed to save as model'),
  });

  const handleSaveAsModel = () => {
    const name = prompt('Enter model name:');
    if (name) saveAsModelMutation.mutate(name);
  };

  const handleExportCsv = () => {
    if (!results) return;
    const header = results.columns.join(',');
    const rows = results.rows.map((row) => results.columns.map((col) => {
      const val = row[col];
      const str = String(val ?? '');
      return str.includes(',') ? `"${str}"` : str;
    }).join(','));
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'query_results.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box sx={{ height: 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h4">Query Console</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<SaveIcon />} onClick={handleSaveAsModel} disabled={!sql}>
            Save as Model
          </Button>
          <Button
            variant="contained"
            startIcon={executeMutation.isPending ? <CircularProgress size={16} color="inherit" /> : <PlayArrowIcon />}
            onClick={() => executeMutation.mutate()}
            disabled={executeMutation.isPending || !sql.trim()}
          >
            Execute Query
          </Button>
        </Box>
      </Box>

      <Paper variant="outlined" sx={{ flex: '0 0 auto', mb: 2 }}>
        <SqlEditor value={sql} onChange={setSql} height="200px" />
      </Paper>

      <Divider sx={{ mb: 2 }} />

      <Box sx={{ flexGrow: 1, overflow: 'auto' }}>
        {results ? (
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="subtitle2">
                Results ({results.row_count} rows, {results.execution_time.toFixed(2)}s)
              </Typography>
              <Button size="small" startIcon={<DownloadIcon />} onClick={handleExportCsv}>
                Export CSV
              </Button>
            </Box>
            <DataGrid
              columns={results.columns.map((c) => ({ field: c, headerName: c }))}
              rows={results.rows}
              height="calc(100vh - 420px)"
            />
          </Box>
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
            <Typography variant="body2" color="text.secondary">
              Execute a query to see results
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default QueryConsole;
