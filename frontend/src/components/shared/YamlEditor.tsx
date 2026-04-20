import React from 'react';
import Editor from '@monaco-editor/react';
import { Box } from '@mui/material';

interface YamlEditorProps {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  height?: string | number;
}

const YamlEditor: React.FC<YamlEditorProps> = ({ value, onChange, readOnly = false, height = '400px' }) => {
  return (
    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, overflow: 'hidden' }}>
      <Editor
        height={height}
        language="yaml"
        value={value}
        onChange={(val) => onChange?.(val || '')}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 14,
          lineNumbers: 'on',
          wordWrap: 'on',
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 2,
        }}
        theme="vs-dark"
      />
    </Box>
  );
};

export default YamlEditor;
