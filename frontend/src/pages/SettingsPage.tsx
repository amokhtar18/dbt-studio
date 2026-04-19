import React from 'react';
import {
  Box, Typography, Paper, Switch, FormControlLabel, TextField, Button,
  List, ListItem, ListItemText, ListItemSecondaryAction, Chip, CircularProgress,
  Divider, Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { settingsApi } from '@/api/settings';
import { useAppStore } from '@/store';
import toast from 'react-hot-toast';

const SettingsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { theme, toggleTheme } = useAppStore();
  const [installOpen, setInstallOpen] = React.useState(false);
  const [adapterName, setAdapterName] = React.useState('');

  const { data: settings, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: settingsApi.get,
  });

  const { data: adapters } = useQuery({
    queryKey: ['adapters'],
    queryFn: settingsApi.getAdapters,
  });

  const updateMutation = useMutation({
    mutationFn: settingsApi.update,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Settings saved');
    },
    onError: () => toast.error('Failed to save settings'),
  });

  const installMutation = useMutation({
    mutationFn: settingsApi.installAdapter,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adapters'] });
      setInstallOpen(false);
      setAdapterName('');
      toast.success('Adapter installed');
    },
    onError: () => toast.error('Failed to install adapter'),
  });

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box>;

  return (
    <Box sx={{ maxWidth: 800 }}>
      <Typography variant="h4" gutterBottom>Settings</Typography>

      <Paper variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>General</Typography>

        <Box sx={{ mb: 3 }}>
          <Typography variant="body2" color="text.secondary" gutterBottom>dbt Version</Typography>
          <Chip label={settings?.dbt_version || 'Unknown'} />
        </Box>

        <Box sx={{ mb: 3 }}>
          <TextField
            label="Default Threads"
            type="number"
            size="small"
            value={settings?.default_threads || 4}
            onChange={(e) => updateMutation.mutate({ default_threads: parseInt(e.target.value) })}
            inputProps={{ min: 1, max: 64 }}
          />
        </Box>

        <Divider sx={{ my: 2 }} />

        <Typography variant="h6" gutterBottom>Appearance</Typography>
        <FormControlLabel
          control={<Switch checked={theme === 'dark'} onChange={toggleTheme} />}
          label={`Theme: ${theme === 'dark' ? 'Dark' : 'Light'}`}
        />
      </Paper>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Installed Adapters</Typography>
          <Button variant="outlined" startIcon={<DownloadIcon />} onClick={() => setInstallOpen(true)}>
            Install Adapter
          </Button>
        </Box>

        {adapters && adapters.length > 0 ? (
          <List disablePadding>
            {adapters.map((adapter) => (
              <ListItem key={adapter} divider>
                <ListItemText primary={adapter} primaryTypographyProps={{ fontFamily: 'monospace' }} />
                <ListItemSecondaryAction>
                  <Chip label="Installed" size="small" color="success" variant="outlined" />
                </ListItemSecondaryAction>
              </ListItem>
            ))}
          </List>
        ) : (
          <Typography variant="body2" color="text.secondary">No adapters detected</Typography>
        )}
      </Paper>

      <Dialog open={installOpen} onClose={() => setInstallOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Install Adapter</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            size="small"
            label="Adapter Name"
            value={adapterName}
            onChange={(e) => setAdapterName(e.target.value)}
            placeholder="e.g. dbt-postgres, dbt-snowflake"
            sx={{ mt: 1 }}
            helperText="Enter the pip package name of the dbt adapter"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setInstallOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => installMutation.mutate(adapterName)} disabled={!adapterName || installMutation.isPending}>
            {installMutation.isPending ? <CircularProgress size={20} /> : 'Install'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SettingsPage;
