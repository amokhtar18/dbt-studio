import React from 'react';
import { Box, TextField, Select, MenuItem, FormControl, InputLabel, Switch, FormControlLabel, Button, Typography } from '@mui/material';

interface FieldSchema {
  name: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'boolean' | 'textarea' | 'tags';
  options?: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  helperText?: string;
}

interface ResourceFormProps {
  schema: FieldSchema[];
  values: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  onSubmit?: () => void;
  submitLabel?: string;
  title?: string;
}

const ResourceForm: React.FC<ResourceFormProps> = ({ schema, values, onChange, onSubmit, submitLabel = 'Save', title }) => {
  const handleChange = (name: string, value: unknown) => {
    onChange({ ...values, [name]: value });
  };

  const renderField = (field: FieldSchema) => {
    const fieldValue = values[field.name];

    switch (field.type) {
      case 'text':
        return (
          <TextField
            key={field.name}
            fullWidth
            size="small"
            label={field.label}
            value={(fieldValue as string) || ''}
            onChange={(e) => handleChange(field.name, e.target.value)}
            required={field.required}
            placeholder={field.placeholder}
            helperText={field.helperText}
            sx={{ mb: 2 }}
          />
        );
      case 'number':
        return (
          <TextField
            key={field.name}
            fullWidth
            size="small"
            type="number"
            label={field.label}
            value={(fieldValue as number) ?? ''}
            onChange={(e) => handleChange(field.name, Number(e.target.value))}
            required={field.required}
            sx={{ mb: 2 }}
          />
        );
      case 'textarea':
        return (
          <TextField
            key={field.name}
            fullWidth
            size="small"
            multiline
            rows={4}
            label={field.label}
            value={(fieldValue as string) || ''}
            onChange={(e) => handleChange(field.name, e.target.value)}
            required={field.required}
            placeholder={field.placeholder}
            sx={{ mb: 2 }}
          />
        );
      case 'select':
        return (
          <FormControl key={field.name} fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel>{field.label}</InputLabel>
            <Select
              value={(fieldValue as string) || ''}
              label={field.label}
              onChange={(e) => handleChange(field.name, e.target.value)}
            >
              {field.options?.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
              ))}
            </Select>
          </FormControl>
        );
      case 'boolean':
        return (
          <FormControlLabel
            key={field.name}
            control={
              <Switch
                checked={!!fieldValue}
                onChange={(e) => handleChange(field.name, e.target.checked)}
              />
            }
            label={field.label}
            sx={{ mb: 2, display: 'block' }}
          />
        );
      case 'tags':
        return (
          <TextField
            key={field.name}
            fullWidth
            size="small"
            label={field.label}
            value={Array.isArray(fieldValue) ? (fieldValue as string[]).join(', ') : ''}
            onChange={(e) => handleChange(field.name, e.target.value.split(',').map((s) => s.trim()).filter(Boolean))}
            helperText={field.helperText || 'Comma-separated values'}
            sx={{ mb: 2 }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <Box>
      {title && <Typography variant="h6" gutterBottom>{title}</Typography>}
      {schema.map(renderField)}
      {onSubmit && (
        <Button variant="contained" onClick={onSubmit} sx={{ mt: 1 }}>
          {submitLabel}
        </Button>
      )}
    </Box>
  );
};

export default ResourceForm;
