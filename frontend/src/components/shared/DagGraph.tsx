import React, { useCallback } from 'react';
import { Box, Paper, ToggleButton, ToggleButtonGroup, IconButton } from '@mui/material';
import CytoscapeComponent from 'react-cytoscapejs';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import FitScreenIcon from '@mui/icons-material/FitScreen';
import cytoscape from 'cytoscape';
import type { StylesheetStyle } from 'cytoscape';

interface DagGraphProps {
  nodes: { id: string; label: string; resource_type: string; status?: string }[];
  edges: { source: string; target: string }[];
  onNodeClick?: (nodeId: string) => void;
  height?: string | number;
  layout?: 'breadthfirst' | 'dagre';
  onLayoutChange?: (layout: 'breadthfirst' | 'dagre') => void;
}

const NODE_COLORS: Record<string, string> = {
  model: '#42A5F5',
  source: '#66BB6A',
  test: '#FFCA28',
  seed: '#AB47BC',
  snapshot: '#FF7043',
  exposure: '#EC407A',
  metric: '#26C6DA',
  semantic_model: '#5C6BC0',
};

const DagGraph: React.FC<DagGraphProps> = ({ nodes, edges, onNodeClick, height = '500px', layout = 'breadthfirst', onLayoutChange }) => {
  const cyRef = React.useRef<cytoscape.Core | null>(null);

  const elements = [
    ...nodes.map((node) => ({
      data: { id: node.id, label: node.label, resource_type: node.resource_type },
    })),
    ...edges.map((edge) => ({
      data: { source: edge.source, target: edge.target },
    })),
  ];

  const stylesheet: StylesheetStyle[] = [
    {
      selector: 'node',
      style: {
        label: 'data(label)',
        'text-valign': 'bottom',
        'text-halign': 'center',
        'font-size': '10px',
        width: 30,
        height: 30,
        'background-color': '#42A5F5',
        color: '#333',
        'text-margin-y': 5,
      },
    },
    ...Object.entries(NODE_COLORS).map(([type, color]) => ({
      selector: `node[resource_type = "${type}"]`,
      style: {
        'background-color': color,
      } as cytoscape.Css.Node,
    })),
    {
      selector: 'edge',
      style: {
        width: 2,
        'line-color': '#999',
        'target-arrow-color': '#999',
        'target-arrow-shape': 'triangle',
        'curve-style': 'bezier',
        'arrow-scale': 0.8,
      },
    },
    {
      selector: 'node:selected',
      style: {
        'border-width': 3,
        'border-color': '#FF694B',
      },
    },
  ];

  const layoutConfig = layout === 'breadthfirst'
    ? { name: 'breadthfirst', directed: true, spacingFactor: 1.5, padding: 50 }
    : { name: 'breadthfirst', directed: true, spacingFactor: 1.5, padding: 50 };

  const handleCyReady = useCallback((cy: cytoscape.Core) => {
    cyRef.current = cy;
    cy.on('tap', 'node', (evt) => {
      const nodeId = evt.target.id();
      onNodeClick?.(nodeId);
    });
  }, [onNodeClick]);

  const handleZoomIn = () => {
    if (cyRef.current) {
      cyRef.current.zoom(cyRef.current.zoom() * 1.3);
    }
  };

  const handleZoomOut = () => {
    if (cyRef.current) {
      cyRef.current.zoom(cyRef.current.zoom() / 1.3);
    }
  };

  const handleFit = () => {
    if (cyRef.current) {
      cyRef.current.fit(undefined, 50);
    }
  };

  return (
    <Paper variant="outlined" sx={{ position: 'relative', height, overflow: 'hidden' }}>
      <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 10, display: 'flex', gap: 0.5 }}>
        <IconButton size="small" onClick={handleZoomIn} sx={{ bgcolor: 'background.paper' }}>
          <ZoomInIcon fontSize="small" />
        </IconButton>
        <IconButton size="small" onClick={handleZoomOut} sx={{ bgcolor: 'background.paper' }}>
          <ZoomOutIcon fontSize="small" />
        </IconButton>
        <IconButton size="small" onClick={handleFit} sx={{ bgcolor: 'background.paper' }}>
          <FitScreenIcon fontSize="small" />
        </IconButton>
      </Box>

      {onLayoutChange && (
        <Box sx={{ position: 'absolute', top: 8, left: 8, zIndex: 10 }}>
          <ToggleButtonGroup
            size="small"
            value={layout}
            exclusive
            onChange={(_, val) => val && onLayoutChange(val)}
            sx={{ bgcolor: 'background.paper' }}
          >
            <ToggleButton value="breadthfirst">Tree</ToggleButton>
            <ToggleButton value="dagre">DAG</ToggleButton>
          </ToggleButtonGroup>
        </Box>
      )}

      <CytoscapeComponent
        elements={elements as cytoscape.ElementDefinition[]}
        stylesheet={stylesheet}
        layout={layoutConfig as cytoscape.LayoutOptions}
        style={{ width: '100%', height: '100%' }}
        cy={(cy: cytoscape.Core) => handleCyReady(cy)}
      />
    </Paper>
  );
};

export default DagGraph;
