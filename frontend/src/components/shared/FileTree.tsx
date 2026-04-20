import React, { useState } from 'react';
import { Box, Typography, IconButton, Collapse, Menu, MenuItem } from '@mui/material';
import FolderIcon from '@mui/icons-material/Folder';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { FileNode } from '@/types';

interface FileTreeProps {
  nodes: FileNode[];
  onSelect: (node: FileNode) => void;
  selectedPath?: string;
  onContextAction?: (action: 'create' | 'rename' | 'delete', node: FileNode) => void;
}

const FileTreeItem: React.FC<{
  node: FileNode;
  depth: number;
  onSelect: (node: FileNode) => void;
  selectedPath?: string;
  onContextAction?: (action: 'create' | 'rename' | 'delete', node: FileNode) => void;
}> = ({ node, depth, onSelect, selectedPath, onContextAction }) => {
  const [expanded, setExpanded] = useState(depth < 2);
  const [contextMenu, setContextMenu] = useState<{ mouseX: number; mouseY: number } | null>(null);

  const isSelected = selectedPath === node.path;
  const isDirectory = node.type === 'directory';

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ mouseX: e.clientX, mouseY: e.clientY });
  };

  const handleMenuAction = (action: 'create' | 'rename' | 'delete') => {
    setContextMenu(null);
    onContextAction?.(action, node);
  };

  const getFileIcon = (name: string) => {
    if (name.endsWith('.sql')) return <InsertDriveFileIcon sx={{ fontSize: 16, color: '#42A5F5' }} />;
    if (name.endsWith('.yml') || name.endsWith('.yaml')) return <InsertDriveFileIcon sx={{ fontSize: 16, color: '#66BB6A' }} />;
    if (name.endsWith('.csv')) return <InsertDriveFileIcon sx={{ fontSize: 16, color: '#AB47BC' }} />;
    if (name.endsWith('.md')) return <InsertDriveFileIcon sx={{ fontSize: 16, color: '#78909C' }} />;
    return <InsertDriveFileIcon sx={{ fontSize: 16, color: '#90A4AE' }} />;
  };

  return (
    <>
      <Box
        onClick={() => {
          if (isDirectory) setExpanded(!expanded);
          else onSelect(node);
        }}
        onContextMenu={handleContextMenu}
        sx={{
          display: 'flex',
          alignItems: 'center',
          pl: depth * 2,
          pr: 1,
          py: 0.3,
          cursor: 'pointer',
          bgcolor: isSelected ? 'action.selected' : 'transparent',
          '&:hover': { bgcolor: 'action.hover' },
          borderRadius: 0.5,
        }}
      >
        {isDirectory ? (
          <>
            {expanded ? <ExpandMoreIcon sx={{ fontSize: 16 }} /> : <ChevronRightIcon sx={{ fontSize: 16 }} />}
            {expanded ? <FolderOpenIcon sx={{ fontSize: 16, ml: 0.5, color: '#FFA726' }} /> : <FolderIcon sx={{ fontSize: 16, ml: 0.5, color: '#FFA726' }} />}
          </>
        ) : (
          <Box sx={{ ml: 2.5 }}>{getFileIcon(node.name)}</Box>
        )}
        <Typography variant="body2" sx={{ ml: 1, fontSize: '13px', flexGrow: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {node.name}
        </Typography>
        {onContextAction && (
          <IconButton size="small" onClick={handleContextMenu} sx={{ opacity: 0.5, '&:hover': { opacity: 1 } }}>
            <MoreVertIcon sx={{ fontSize: 14 }} />
          </IconButton>
        )}
      </Box>

      {isDirectory && node.children && (
        <Collapse in={expanded}>
          {node.children.map((child) => (
            <FileTreeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              onSelect={onSelect}
              selectedPath={selectedPath}
              onContextAction={onContextAction}
            />
          ))}
        </Collapse>
      )}

      <Menu
        open={contextMenu !== null}
        onClose={() => setContextMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={contextMenu ? { top: contextMenu.mouseY, left: contextMenu.mouseX } : undefined}
      >
        {isDirectory && <MenuItem onClick={() => handleMenuAction('create')}>New File</MenuItem>}
        <MenuItem onClick={() => handleMenuAction('rename')}>Rename</MenuItem>
        <MenuItem onClick={() => handleMenuAction('delete')}>Delete</MenuItem>
      </Menu>
    </>
  );
};

const FileTree: React.FC<FileTreeProps> = ({ nodes, onSelect, selectedPath, onContextAction }) => {
  return (
    <Box sx={{ py: 1 }}>
      {nodes.map((node) => (
        <FileTreeItem
          key={node.path}
          node={node}
          depth={0}
          onSelect={onSelect}
          selectedPath={selectedPath}
          onContextAction={onContextAction}
        />
      ))}
    </Box>
  );
};

export default FileTree;
