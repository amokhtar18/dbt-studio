import React, { useState } from 'react';
import { Box, Typography, Paper, Button, CircularProgress } from '@mui/material';
import AutoStoriesIcon from '@mui/icons-material/AutoStories';
import { useQuery } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { useDbt } from '@/hooks/useDbt';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';

const DocsPage: React.FC = () => {
  const { projectId } = useProject();
  const { execute, isRunning } = useDbt({ projectId });
  const [docsGenerated, setDocsGenerated] = useState(false);

  const handleGenerateDocs = () => {
    execute('docs generate');
    setDocsGenerated(true);
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h4">Documentation</Typography>
        <Button
          variant="contained"
          startIcon={isRunning ? <CircularProgress size={16} color="inherit" /> : <AutoStoriesIcon />}
          onClick={handleGenerateDocs}
          disabled={isRunning}
        >
          Generate Docs
        </Button>
      </Box>

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>About dbt Docs</Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Generate documentation for your dbt project. This will create a browsable documentation site
          with model descriptions, column details, and lineage graphs.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Run <code>dbt docs generate</code> to create the documentation artifacts, then serve them locally.
        </Typography>
      </Paper>

      {docsGenerated ? (
        <Paper variant="outlined" sx={{ height: 'calc(100vh - 350px)', overflow: 'hidden' }}>
          <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography variant="subtitle2">Documentation Preview</Typography>
            <Typography variant="caption" color="text.secondary">
              Documentation has been generated. In production, this would display the dbt docs site.
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80%' }}>
            <EmptyState
              icon={<AutoStoriesIcon sx={{ fontSize: 64 }} />}
              title="Docs Generated"
              description="Your documentation has been generated. Run 'dbt docs serve' to view it in a browser."
            />
          </Box>
        </Paper>
      ) : (
        <EmptyState
          icon={<AutoStoriesIcon sx={{ fontSize: 64 }} />}
          title="No Documentation Generated"
          description="Click 'Generate Docs' to create documentation for your project."
          actionLabel="Generate Docs"
          onAction={handleGenerateDocs}
        />
      )}
    </Box>
  );
};

export default DocsPage;
