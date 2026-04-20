import React, { useState } from 'react';
import {
  Box,
  TextField,
  Chip,
  Button,
  IconButton,
  Typography,
  ToggleButton,
  ToggleButtonGroup,
  Paper,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import TextFieldsIcon from '@mui/icons-material/TextFields';

interface SelectorBuilderProps {
  value: string;
  onChange: (value: string) => void;
}

const METHODS = ['tag:', 'path:', 'config.materialized:', 'source:', 'exposure:', 'metric:', 'fqn:'];
const OPERATORS = ['+', '1+', '2+', '@'];

const SelectorBuilder: React.FC<SelectorBuilderProps> = ({ value, onChange }) => {
  const [mode, setMode] = useState<'visual' | 'text'>('visual');
  const [selectedMethods, setSelectedMethods] = useState<string[]>([]);
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [nodeInput, setNodeInput] = useState('');

  const buildSelector = () => {
    const parts: string[] = [];
    if (prefix) parts.push(prefix);
    if (nodeInput) parts.push(nodeInput);
    if (suffix) parts.push(suffix);
    const selector = parts.join('');
    onChange(selector);
  };

  const addMethod = (method: string) => {
    const newMethods = [...selectedMethods, method];
    setSelectedMethods(newMethods);
    const combined = newMethods.join(' ');
    onChange(combined);
  };

  const removeMethod = (index: number) => {
    const newMethods = selectedMethods.filter((_, i) => i !== index);
    setSelectedMethods(newMethods);
    onChange(newMethods.join(' '));
  };

  const handleModeChange = (_: React.MouseEvent<HTMLElement>, newMode: 'visual' | 'text') => {
    if (newMode) setMode(newMode);
  };

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="subtitle2">Node Selector</Typography>
        <ToggleButtonGroup size="small" value={mode} exclusive onChange={handleModeChange}>
          <ToggleButton value="visual">
            <EditIcon fontSize="small" sx={{ mr: 0.5 }} /> Visual
          </ToggleButton>
          <ToggleButton value="text">
            <TextFieldsIcon fontSize="small" sx={{ mr: 0.5 }} /> Text
          </ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {mode === 'text' ? (
        <TextField
          fullWidth
          size="small"
          placeholder="e.g. tag:finance +my_model"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          sx={{ fontFamily: 'monospace' }}
        />
      ) : (
        <Box>
          <Box sx={{ mb: 2 }}>
            <Typography variant="caption" color="text.secondary" gutterBottom>
              Graph Operators
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
              <Box>
                <Typography variant="caption" color="text.secondary">Prefix</Typography>
                <ToggleButtonGroup
                  size="small"
                  value={prefix}
                  exclusive
                  onChange={(_, val) => { setPrefix(val || ''); buildSelector(); }}
                >
                  {OPERATORS.map((op) => (
                    <ToggleButton key={`pre-${op}`} value={op}>{op}</ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Suffix</Typography>
                <ToggleButtonGroup
                  size="small"
                  value={suffix}
                  exclusive
                  onChange={(_, val) => { setSuffix(val || ''); buildSelector(); }}
                >
                  {OPERATORS.map((op) => (
                    <ToggleButton key={`suf-${op}`} value={op}>{op}</ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </Box>
            </Box>
          </Box>

          <Box sx={{ mb: 2 }}>
            <Typography variant="caption" color="text.secondary" gutterBottom>
              Methods
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
              {METHODS.map((method) => (
                <Chip
                  key={method}
                  label={method}
                  size="small"
                  variant="outlined"
                  onClick={() => addMethod(method)}
                  icon={<AddIcon />}
                />
              ))}
            </Box>
          </Box>

          <Box sx={{ mb: 2 }}>
            <Typography variant="caption" color="text.secondary" gutterBottom>
              Selected
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5, minHeight: 32 }}>
              {selectedMethods.map((method, idx) => (
                <Chip
                  key={idx}
                  label={method}
                  size="small"
                  color="primary"
                  onDelete={() => removeMethod(idx)}
                />
              ))}
            </Box>
          </Box>

          <TextField
            fullWidth
            size="small"
            label="Node name or path"
            value={nodeInput}
            onChange={(e) => { setNodeInput(e.target.value); }}
            onBlur={buildSelector}
          />
        </Box>
      )}

      <Box sx={{ mt: 2, p: 1, bgcolor: 'action.hover', borderRadius: 1, fontFamily: 'monospace', fontSize: '13px' }}>
        <Typography variant="caption" color="text.secondary">Preview: </Typography>
        <Typography component="span" variant="body2" sx={{ fontFamily: 'monospace' }}>
          {value || '(all nodes)'}
        </Typography>
      </Box>
    </Paper>
  );
};

export default SelectorBuilder;
