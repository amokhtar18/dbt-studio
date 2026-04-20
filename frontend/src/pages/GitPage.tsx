import React, { useState } from 'react';
import {
  Box, Typography, Paper, Button, List, ListItem, ListItemText, Checkbox,
  TextField, CircularProgress, Grid, Chip, Divider, ListItemButton,
} from '@mui/material';
import CommitIcon from '@mui/icons-material/Commit';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CloudDownloadIcon from '@mui/icons-material/CloudDownload';
import AddIcon from '@mui/icons-material/Add';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { gitApi } from '@/api/git';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';
import Editor, { DiffEditor } from '@monaco-editor/react';

const GitPage: React.FC = () => {
  const { projectId } = useProject();
  const queryClient = useQueryClient();
  const [commitMessage, setCommitMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [newBranch, setNewBranch] = useState('');
  const [showBranchInput, setShowBranchInput] = useState(false);

  const { data: status, isLoading } = useQuery({
    queryKey: ['git-status', projectId],
    queryFn: () => gitApi.getStatus(projectId),
    enabled: !!projectId,
  });

  const { data: diff } = useQuery({
    queryKey: ['git-diff', projectId, selectedFile],
    queryFn: () => gitApi.getDiff(projectId, selectedFile!),
    enabled: !!projectId && !!selectedFile,
  });

  const { data: branches } = useQuery({
    queryKey: ['git-branches', projectId],
    queryFn: () => gitApi.getBranches(projectId),
    enabled: !!projectId,
  });

  const { data: commits } = useQuery({
    queryKey: ['git-commits', projectId],
    queryFn: () => gitApi.getCommits(projectId, 10),
    enabled: !!projectId,
  });

  const stageMutation = useMutation({
    mutationFn: (files: string[]) => gitApi.stage(projectId, files),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['git-status', projectId] });
      toast.success('Files staged');
    },
    onError: () => toast.error('Failed to stage files'),
  });

  const unstageMutation = useMutation({
    mutationFn: (files: string[]) => gitApi.unstage(projectId, files),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['git-status', projectId] });
      toast.success('Files unstaged');
    },
    onError: () => toast.error('Failed to unstage files'),
  });

  const commitMutation = useMutation({
    mutationFn: () => gitApi.commit(projectId, commitMessage),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['git-status', projectId] });
      queryClient.invalidateQueries({ queryKey: ['git-commits', projectId] });
      setCommitMessage('');
      toast.success('Changes committed');
    },
    onError: () => toast.error('Failed to commit'),
  });

  const pullMutation = useMutation({
    mutationFn: () => gitApi.pull(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['git-status', projectId] });
      toast.success('Pulled latest changes');
    },
    onError: () => toast.error('Failed to pull'),
  });

  const pushMutation = useMutation({
    mutationFn: () => gitApi.push(projectId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['git-status', projectId] });
      toast.success('Changes pushed');
    },
    onError: () => toast.error('Failed to push'),
  });

  const checkoutMutation = useMutation({
    mutationFn: (branch: string) => gitApi.checkout(projectId, branch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['git-status', projectId] });
      toast.success('Branch switched');
    },
    onError: () => toast.error('Failed to switch branch'),
  });

  const createBranchMutation = useMutation({
    mutationFn: () => gitApi.createBranch(projectId, newBranch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['git-branches', projectId] });
      setNewBranch('');
      setShowBranchInput(false);
      toast.success('Branch created');
    },
    onError: () => toast.error('Failed to create branch'),
  });

  const toggleFileSelection = (file: string) => {
    const newSet = new Set(selectedFiles);
    if (newSet.has(file)) newSet.delete(file);
    else newSet.add(file);
    setSelectedFiles(newSet);
  };

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;
  if (!status) return <EmptyState title="Git Not Available" description="This project may not be a git repository." />;

  const allModified = [...(status.modified || []), ...(status.untracked || [])];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box>
          <Typography variant="h4">Version Control</Typography>
          <Box sx={{ display: 'flex', gap: 1, mt: 0.5, alignItems: 'center' }}>
            <Chip label={`Branch: ${status.branch}`} size="small" color="primary" />
            {status.ahead > 0 && <Chip label={`↑ ${status.ahead}`} size="small" color="info" />}
            {status.behind > 0 && <Chip label={`↓ ${status.behind}`} size="small" color="warning" />}
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outlined" startIcon={<CloudDownloadIcon />} onClick={() => pullMutation.mutate()} disabled={pullMutation.isPending}>
            Pull
          </Button>
          <Button variant="outlined" startIcon={<CloudUploadIcon />} onClick={() => pushMutation.mutate()} disabled={pushMutation.isPending}>
            Push
          </Button>
        </Box>
      </Box>

      <Grid container spacing={2}>
        {/* File Status */}
        <Grid item xs={12} md={4}>
          <Paper variant="outlined" sx={{ mb: 2 }}>
            <Box sx={{ p: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2">Staged ({status.staged?.length || 0})</Typography>
              {status.staged && status.staged.length > 0 && (
                <Button size="small" onClick={() => unstageMutation.mutate(status.staged)}>Unstage All</Button>
              )}
            </Box>
            <List dense disablePadding sx={{ maxHeight: 150, overflow: 'auto' }}>
              {(status.staged || []).map((file) => (
                <ListItem key={file} disablePadding>
                  <ListItemButton onClick={() => setSelectedFile(file)} dense selected={selectedFile === file}>
                    <ListItemText primary={file} primaryTypographyProps={{ fontSize: '12px', fontFamily: 'monospace' }} />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </Paper>

          <Paper variant="outlined" sx={{ mb: 2 }}>
            <Box sx={{ p: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2">Modified & Untracked ({allModified.length})</Typography>
              {allModified.length > 0 && (
                <Button size="small" onClick={() => stageMutation.mutate(Array.from(selectedFiles).length > 0 ? Array.from(selectedFiles) : allModified)}>
                  Stage{selectedFiles.size > 0 ? ` (${selectedFiles.size})` : ' All'}
                </Button>
              )}
            </Box>
            <List dense disablePadding sx={{ maxHeight: 200, overflow: 'auto' }}>
              {allModified.map((file) => (
                <ListItem key={file} disablePadding>
                  <Checkbox size="small" checked={selectedFiles.has(file)} onChange={() => toggleFileSelection(file)} sx={{ py: 0 }} />
                  <ListItemButton onClick={() => setSelectedFile(file)} dense selected={selectedFile === file}>
                    <ListItemText primary={file} primaryTypographyProps={{ fontSize: '12px', fontFamily: 'monospace' }} />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </Paper>

          {/* Commit Form */}
          <Paper variant="outlined" sx={{ p: 2 }}>
            <TextField
              fullWidth
              size="small"
              label="Commit Message"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              multiline
              rows={2}
              sx={{ mb: 1 }}
            />
            <Button
              fullWidth
              variant="contained"
              startIcon={<CommitIcon />}
              onClick={() => commitMutation.mutate()}
              disabled={!commitMessage || !(status.staged && status.staged.length > 0)}
            >
              Commit
            </Button>
          </Paper>

          {/* Branches */}
          <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography variant="subtitle2">Branches</Typography>
              <Button size="small" startIcon={<AddIcon />} onClick={() => setShowBranchInput(true)}>New</Button>
            </Box>
            {showBranchInput && (
              <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                <TextField size="small" placeholder="branch-name" value={newBranch} onChange={(e) => setNewBranch(e.target.value)} fullWidth />
                <Button size="small" variant="contained" onClick={() => createBranchMutation.mutate()} disabled={!newBranch}>Create</Button>
              </Box>
            )}
            <List dense disablePadding sx={{ maxHeight: 150, overflow: 'auto' }}>
              {(branches || []).map((branch) => (
                <ListItem key={branch} disablePadding>
                  <ListItemButton onClick={() => checkoutMutation.mutate(branch)} dense>
                    <ListItemText
                      primary={branch}
                      primaryTypographyProps={{ fontSize: '13px', fontWeight: branch === status.branch ? 600 : 400 }}
                    />
                    {branch === status.branch && <Chip label="current" size="small" color="primary" />}
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>

        {/* Diff Viewer */}
        <Grid item xs={12} md={8}>
          {selectedFile && diff ? (
            <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
              <Box sx={{ p: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                <Typography variant="subtitle2" sx={{ fontFamily: 'monospace' }}>{selectedFile}</Typography>
              </Box>
              <DiffEditor
                height="400px"
                language="sql"
                original={diff.original}
                modified={diff.modified}
                theme="vs-dark"
                options={{ readOnly: true, renderSideBySide: true }}
              />
            </Paper>
          ) : (
            <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">Select a file to view diff</Typography>
            </Paper>
          )}

          {/* Recent Commits */}
          <Paper variant="outlined" sx={{ mt: 2, p: 2 }}>
            <Typography variant="subtitle2" gutterBottom>Recent Commits</Typography>
            <List dense disablePadding>
              {(commits || []).map((commit) => (
                <ListItem key={commit.sha} divider>
                  <ListItemText
                    primary={commit.message}
                    secondary={`${commit.author} • ${commit.sha.substring(0, 7)}`}
                    primaryTypographyProps={{ fontSize: '13px' }}
                    secondaryTypographyProps={{ fontSize: '11px', fontFamily: 'monospace' }}
                  />
                </ListItem>
              ))}
            </List>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default GitPage;
