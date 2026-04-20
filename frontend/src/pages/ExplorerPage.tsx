import React, { useState } from 'react';
import {
  Box, Typography, Paper, TextField, Drawer, List, ListItem, ListItemText,
  FormControlLabel, Checkbox, FormGroup, CircularProgress, IconButton, Chip,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useProject } from '@/hooks/useProject';
import { explorerApi } from '@/api/explorer';
import DagGraph from '@/components/shared/DagGraph';
import EmptyState from '@/components/shared/EmptyState';

const RESOURCE_TYPES = ['model', 'source', 'test', 'seed', 'snapshot', 'exposure', 'metric'];

const ExplorerPage: React.FC = () => {
  const { projectId } = useProject();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, boolean>>(
    Object.fromEntries(RESOURCE_TYPES.map((t) => [t, true]))
  );
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [nodeDetail, setNodeDetail] = useState<Record<string, unknown> | null>(null);
  const [layout, setLayout] = useState<'breadthfirst' | 'dagre'>('breadthfirst');

  const activeFilters = Object.entries(filters).filter(([_, v]) => v).map(([k]) => k);

  const { data: dagData, isLoading } = useQuery({
    queryKey: ['dag', projectId, activeFilters],
    queryFn: () => explorerApi.getDag(projectId, { resource_type: activeFilters }),
    enabled: !!projectId,
  });

  const { data: searchResults } = useQuery({
    queryKey: ['dag-search', projectId, search],
    queryFn: () => explorerApi.search(projectId, search),
    enabled: !!projectId && search.length > 2,
  });

  const handleNodeClick = async (nodeId: string) => {
    setSelectedNode(nodeId);
    try {
      const detail = await explorerApi.getNodeDetail(projectId, nodeId);
      setNodeDetail(detail);
    } catch {
      setNodeDetail(null);
    }
  };

  const handleToggleFilter = (type: string) => {
    setFilters((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const filteredNodes = dagData?.nodes.filter((n) => {
    if (search && !n.label.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  }) || [];

  const filteredEdges = dagData?.edges.filter((e) => {
    const nodeIds = new Set(filteredNodes.map((n) => n.id));
    return nodeIds.has(e.source) && nodeIds.has(e.target);
  }) || [];

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ display: 'flex', height: 'calc(100vh - 120px)' }}>
      {/* Filter Sidebar */}
      <Paper variant="outlined" sx={{ width: 240, flexShrink: 0, mr: 2, overflow: 'auto', p: 2 }}>
        <Typography variant="subtitle2" gutterBottom>Filters</Typography>

        <TextField
          fullWidth
          size="small"
          placeholder="Search nodes..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{ startAdornment: <SearchIcon sx={{ mr: 0.5, color: 'text.secondary' }} fontSize="small" /> }}
          sx={{ mb: 2 }}
        />

        {search.length > 2 && searchResults && (
          <Paper variant="outlined" sx={{ mb: 2, maxHeight: 150, overflow: 'auto' }}>
            <List dense disablePadding>
              {searchResults.map((r) => (
                <ListItem key={r.id} disablePadding>
                  <ListItemText
                    primary={r.label}
                    secondary={r.resource_type}
                    primaryTypographyProps={{ fontSize: '12px' }}
                    sx={{ px: 1, cursor: 'pointer' }}
                    onClick={() => handleNodeClick(r.id)}
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        )}

        <Typography variant="caption" color="text.secondary" gutterBottom>Resource Types</Typography>
        <FormGroup>
          {RESOURCE_TYPES.map((type) => (
            <FormControlLabel
              key={type}
              control={<Checkbox size="small" checked={filters[type]} onChange={() => handleToggleFilter(type)} />}
              label={<Typography variant="body2" sx={{ textTransform: 'capitalize' }}>{type}</Typography>}
            />
          ))}
        </FormGroup>

        <Box sx={{ mt: 2 }}>
          <Typography variant="caption" color="text.secondary">
            {filteredNodes.length} nodes, {filteredEdges.length} edges
          </Typography>
        </Box>
      </Paper>

      {/* DAG Graph */}
      <Box sx={{ flexGrow: 1, position: 'relative' }}>
        {filteredNodes.length > 0 ? (
          <DagGraph
            nodes={filteredNodes}
            edges={filteredEdges}
            height="100%"
            layout={layout}
            onLayoutChange={setLayout}
            onNodeClick={handleNodeClick}
          />
        ) : (
          <EmptyState title="No Nodes" description="Adjust filters or run dbt compile to generate lineage." />
        )}
      </Box>

      {/* Node Detail Drawer */}
      <Drawer anchor="right" open={selectedNode !== null} onClose={() => setSelectedNode(null)} PaperProps={{ sx: { width: 360, p: 3 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Node Details</Typography>
          <IconButton onClick={() => setSelectedNode(null)}><CloseIcon /></IconButton>
        </Box>
        {nodeDetail ? (
          <Box>
            <Typography variant="subtitle2" gutterBottom>{String(nodeDetail['name'] || selectedNode)}</Typography>
            {typeof nodeDetail['resource_type'] === 'string' && <Chip label={nodeDetail['resource_type']} size="small" sx={{ mb: 2 }} />}
            {typeof nodeDetail['description'] === 'string' && <Typography variant="body2" sx={{ mb: 2 }}>{nodeDetail['description']}</Typography>}
            {typeof nodeDetail['path'] === 'string' && (
              <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace', fontSize: '12px', mb: 1 }}>
                {nodeDetail['path']}
              </Typography>
            )}
            <Box sx={{ mt: 2 }}>
              {Object.entries(nodeDetail).filter(([k]) => !['name', 'resource_type', 'description', 'path'].includes(k)).map(([key, val]) => (
                <Box key={key} sx={{ mb: 1 }}>
                  <Typography variant="caption" color="text.secondary">{key}</Typography>
                  <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{String(JSON.stringify(val) ?? '')}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        ) : (
          <CircularProgress />
        )}
      </Drawer>
    </Box>
  );
};

export default ExplorerPage;
