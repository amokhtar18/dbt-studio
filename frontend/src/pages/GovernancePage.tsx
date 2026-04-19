import React, { useState } from 'react';
import {
  Box, Typography, Paper, Tabs, Tab, Button, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Select, MenuItem, FormControl, InputLabel,
  CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  Chip, IconButton,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useProject } from '@/hooks/useProject';
import { governanceApi } from '@/api/governance';
import EmptyState from '@/components/shared/EmptyState';
import toast from 'react-hot-toast';

const GovernancePage: React.FC = () => {
  const { projectId } = useProject();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState(0);
  const [addGroupOpen, setAddGroupOpen] = useState(false);
  const [groupForm, setGroupForm] = useState({ name: '', owner_name: '', owner_email: '' });

  const { data: groups, isLoading: groupsLoading } = useQuery({
    queryKey: ['groups', projectId],
    queryFn: () => governanceApi.getGroups(projectId),
    enabled: !!projectId && activeTab === 0,
  });

  const { data: accessList, isLoading: accessLoading } = useQuery({
    queryKey: ['access', projectId],
    queryFn: () => governanceApi.getModelAccess(projectId),
    enabled: !!projectId && activeTab === 1,
  });

  const { data: contracts, isLoading: contractsLoading } = useQuery({
    queryKey: ['contracts', projectId],
    queryFn: () => governanceApi.getContracts(projectId),
    enabled: !!projectId && activeTab === 2,
  });

  const createGroupMutation = useMutation({
    mutationFn: () => governanceApi.createGroup(projectId, { name: groupForm.name, owner: { name: groupForm.owner_name, email: groupForm.owner_email } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups', projectId] });
      setAddGroupOpen(false);
      setGroupForm({ name: '', owner_name: '', owner_email: '' });
      toast.success('Group created');
    },
    onError: () => toast.error('Failed to create group'),
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (groupId: string) => governanceApi.deleteGroup(projectId, groupId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups', projectId] });
      toast.success('Group deleted');
    },
  });

  const updateAccessMutation = useMutation({
    mutationFn: ({ modelId, access }: { modelId: string; access: string }) => governanceApi.updateModelAccess(projectId, modelId, access),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['access', projectId] });
      toast.success('Access updated');
    },
  });

  const isLoading = (activeTab === 0 && groupsLoading) || (activeTab === 1 && accessLoading) || (activeTab === 2 && contractsLoading);

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Governance</Typography>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
        <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)}>
          <Tab label="Groups" />
          <Tab label="Access" />
          <Tab label="Contracts" />
          <Tab label="Versions" />
        </Tabs>
      </Box>

      {activeTab === 0 && (
        <Box>
          <Button startIcon={<AddIcon />} variant="outlined" onClick={() => setAddGroupOpen(true)} sx={{ mb: 2 }}>
            Create Group
          </Button>
          {!groups || groups.length === 0 ? (
            <EmptyState title="No Groups" description="Create groups to organize model ownership." actionLabel="Create Group" onAction={() => setAddGroupOpen(true)} />
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Group Name</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Owner</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {groups.map((g) => (
                    <TableRow key={g.id}>
                      <TableCell>{g.name}</TableCell>
                      <TableCell>{g.owner.name} {g.owner.email && `(${g.owner.email})`}</TableCell>
                      <TableCell>
                        <IconButton size="small" color="error" onClick={() => deleteGroupMutation.mutate(g.id)}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      {activeTab === 1 && (
        <Box>
          {!accessList || accessList.length === 0 ? (
            <EmptyState title="No Model Access Data" description="Model access levels will appear here once configured." />
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Model</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Group</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Access Level</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {accessList.map((item) => (
                    <TableRow key={item.model_id}>
                      <TableCell sx={{ fontFamily: 'monospace' }}>{item.name}</TableCell>
                      <TableCell>{item.group || '-'}</TableCell>
                      <TableCell>
                        <FormControl size="small" sx={{ minWidth: 120 }}>
                          <Select
                            value={item.access}
                            onChange={(e) => updateAccessMutation.mutate({ modelId: item.model_id, access: e.target.value })}
                          >
                            <MenuItem value="private">Private</MenuItem>
                            <MenuItem value="protected">Protected</MenuItem>
                            <MenuItem value="public">Public</MenuItem>
                          </Select>
                        </FormControl>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      {activeTab === 2 && (
        <Box>
          {!contracts || contracts.length === 0 ? (
            <EmptyState title="No Contracts" description="Model contracts define column types and constraints." />
          ) : (
            contracts.map((contract) => (
              <Paper key={contract.model_id} variant="outlined" sx={{ p: 2, mb: 2 }}>
                <Typography variant="subtitle2" gutterBottom>{contract.name}</Typography>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Column</TableCell>
                        <TableCell>Data Type</TableCell>
                        <TableCell>Constraints</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {contract.columns.map((col) => (
                        <TableRow key={col.name}>
                          <TableCell sx={{ fontFamily: 'monospace' }}>{col.name}</TableCell>
                          <TableCell>{col.data_type}</TableCell>
                          <TableCell>
                            {col.constraints.map((c) => <Chip key={c} label={c} size="small" sx={{ mr: 0.5 }} />)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            ))
          )}
        </Box>
      )}

      {activeTab === 3 && (
        <EmptyState title="Model Versions" description="Model versioning allows breaking changes to be managed gracefully." />
      )}

      <Dialog open={addGroupOpen} onClose={() => setAddGroupOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Group</DialogTitle>
        <DialogContent>
          <TextField fullWidth size="small" label="Group Name" value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} sx={{ mt: 1, mb: 2 }} />
          <TextField fullWidth size="small" label="Owner Name" value={groupForm.owner_name} onChange={(e) => setGroupForm({ ...groupForm, owner_name: e.target.value })} sx={{ mb: 2 }} />
          <TextField fullWidth size="small" label="Owner Email" value={groupForm.owner_email} onChange={(e) => setGroupForm({ ...groupForm, owner_email: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddGroupOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => createGroupMutation.mutate()} disabled={!groupForm.name}>Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default GovernancePage;
