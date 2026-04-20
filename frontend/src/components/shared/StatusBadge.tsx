import React from 'react';
import { Chip, CircularProgress } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import PendingIcon from '@mui/icons-material/Pending';
import CancelIcon from '@mui/icons-material/Cancel';

interface StatusBadgeProps {
  status: string;
  size?: 'small' | 'medium';
}

const STATUS_CONFIG: Record<string, { color: 'success' | 'error' | 'warning' | 'info' | 'default'; icon: React.ReactElement }> = {
  success: { color: 'success', icon: <CheckCircleIcon fontSize="small" /> },
  pass: { color: 'success', icon: <CheckCircleIcon fontSize="small" /> },
  error: { color: 'error', icon: <ErrorIcon fontSize="small" /> },
  fail: { color: 'error', icon: <ErrorIcon fontSize="small" /> },
  failed: { color: 'error', icon: <ErrorIcon fontSize="small" /> },
  running: { color: 'info', icon: <CircularProgress size={14} /> },
  pending: { color: 'default', icon: <PendingIcon fontSize="small" /> },
  queued: { color: 'default', icon: <PendingIcon fontSize="small" /> },
  cancelled: { color: 'warning', icon: <CancelIcon fontSize="small" /> },
  warn: { color: 'warning', icon: <ErrorIcon fontSize="small" /> },
};

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'small' }) => {
  const config = STATUS_CONFIG[status.toLowerCase()] || { color: 'default' as const, icon: <PendingIcon fontSize="small" /> };

  return (
    <Chip
      label={status}
      color={config.color}
      size={size}
      icon={config.icon}
      variant="outlined"
    />
  );
};

export default StatusBadge;
