import React, { useEffect, useRef } from 'react';
import { Box, Typography, IconButton } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import VerticalAlignBottomIcon from '@mui/icons-material/VerticalAlignBottom';

interface LogStreamProps {
  logs: string[];
  maxHeight?: string | number;
  onClear?: () => void;
}

const LogStream: React.FC<LogStreamProps> = ({ logs, maxHeight = '400px', onClear }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const autoScrollRef = useRef(true);

  useEffect(() => {
    if (autoScrollRef.current && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [logs]);

  const handleScroll = () => {
    if (containerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
      autoScrollRef.current = scrollHeight - scrollTop - clientHeight < 50;
    }
  };

  const scrollToBottom = () => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
      autoScrollRef.current = true;
    }
  };

  const parseLine = (line: string): React.ReactNode => {
    const stripped = line.replace(/\x1b\[[0-9;]*m/g, '');
    let color = 'inherit';
    if (line.includes('\x1b[32m') || line.includes('[32m')) color = '#4CAF50';
    else if (line.includes('\x1b[31m') || line.includes('[31m')) color = '#F44336';
    else if (line.includes('\x1b[33m') || line.includes('[33m')) color = '#FFC107';
    else if (line.includes('\x1b[36m') || line.includes('[36m')) color = '#00BCD4';
    return <span style={{ color }}>{stripped}</span>;
  };

  return (
    <Box sx={{ position: 'relative' }}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, mb: 0.5 }}>
        <IconButton size="small" onClick={scrollToBottom} title="Scroll to bottom">
          <VerticalAlignBottomIcon fontSize="small" />
        </IconButton>
        {onClear && (
          <IconButton size="small" onClick={onClear} title="Clear logs">
            <DeleteIcon fontSize="small" />
          </IconButton>
        )}
      </Box>
      <Box
        ref={containerRef}
        onScroll={handleScroll}
        sx={{
          maxHeight,
          overflow: 'auto',
          backgroundColor: '#1E1E1E',
          borderRadius: 1,
          p: 2,
          fontFamily: '"Fira Code", "Consolas", monospace',
          fontSize: '13px',
          lineHeight: 1.6,
        }}
      >
        {logs.length === 0 ? (
          <Typography variant="body2" sx={{ color: '#666', fontStyle: 'italic' }}>
            Waiting for output...
          </Typography>
        ) : (
          logs.map((line, idx) => (
            <Box key={idx} sx={{ display: 'flex', gap: 1 }}>
              <Typography
                component="span"
                sx={{ color: '#666', minWidth: '40px', textAlign: 'right', userSelect: 'none', fontSize: '13px', fontFamily: 'inherit' }}
              >
                {idx + 1}
              </Typography>
              <Typography component="span" sx={{ color: '#D4D4D4', whiteSpace: 'pre-wrap', wordBreak: 'break-all', fontSize: '13px', fontFamily: 'inherit' }}>
                {parseLine(line)}
              </Typography>
            </Box>
          ))
        )}
      </Box>
    </Box>
  );
};

export default LogStream;
