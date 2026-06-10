import React, { useState, useMemo } from 'react';
import { AgGridReact } from 'ag-grid-react';
import {
  Box,
  Button,
  ButtonGroup,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  Chip
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import CodeIcon from '@mui/icons-material/Code';

// Import AG Grid styles
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-alpine.css';

const LogGrid = ({ rowData }) => {
  const [selectedLog, setSelectedLog] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Column definitions
  const columnDefs = useMemo(() => [
    {
      field: 'timestamp',
      headerName: 'Timestamp',
      sortable: true,
      filter: true,
      width: 200,
      valueFormatter: (params) => {
        if (!params.value) return '';
        return new Date(params.value).toLocaleString();
      }
    },
    {
      field: 'logLevel',
      headerName: 'Level',
      sortable: true,
      filter: true,
      width: 110,
      cellRenderer: (params) => {
        const val = params.value || '';
        let color = 'default';
        if (val === 'ERROR') color = 'error';
        else if (val === 'WARN') color = 'warning';
        else if (val === 'INFO') color = 'success';
        else if (val === 'DEBUG') color = 'primary';
        return <Chip label={val} color={color} size="small" variant="outlined" sx={{ fontWeight: 'bold' }} />;
      }
    },
    { field: 'service', headerName: 'Service', sortable: true, filter: true, width: 150 },
    { field: 'server', headerName: 'Server', sortable: true, filter: true, width: 120 },
    { field: 'instance', headerName: 'Instance', sortable: true, filter: true, width: 120 },
    { field: 'correlationId', headerName: 'Correlation ID', sortable: true, filter: true, width: 160 },
    { field: 'message', headerName: 'Message', sortable: true, filter: true, flex: 1, minWidth: 250 }
  ], []);

  const defaultColDef = useMemo(() => ({
    resizable: true,
  }), []);

  const onRowClicked = (event) => {
    setSelectedLog(event.data);
    setModalOpen(true);
  };

  // Export handlers
  const exportAsJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(rowData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `log_export_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const exportAsCSV = () => {
    if (!rowData || rowData.length === 0) return;
    const headers = ['Timestamp', 'Level', 'Service', 'Server', 'Instance', 'Correlation ID', 'Message'];
    const rows = rowData.map(r => [
      r.timestamp,
      r.logLevel,
      r.service,
      r.server,
      r.instance,
      r.correlationId,
      `"${(r.message || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", encodeURI(csvContent));
    downloadAnchor.setAttribute("download", `log_export_${Date.now()}.csv`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const exportAsTXT = () => {
    if (!rowData || rowData.length === 0) return;
    const lines = rowData.map(r => 
      `[${r.timestamp}] [${r.logLevel}] [${r.server}/${r.instance}/${r.service}] [CorrID:${r.correlationId}] - ${r.message}`
    );
    const txtContent = "data:text/plain;charset=utf-8," + encodeURIComponent(lines.join('\n'));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", txtContent);
    downloadAnchor.setAttribute("download", `log_export_${Date.now()}.txt`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <Box sx={{ width: '100%', mt: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <ButtonGroup variant="outlined" size="small" sx={{ borderColor: 'rgba(255,255,255,0.1)' }}>
          <Button startIcon={<DownloadIcon />} onClick={exportAsCSV} sx={{ color: '#9ea3b0', borderColor: 'rgba(255,255,255,0.12)' }}>CSV</Button>
          <Button startIcon={<DownloadIcon />} onClick={exportAsJSON} sx={{ color: '#9ea3b0', borderColor: 'rgba(255,255,255,0.12)' }}>JSON</Button>
          <Button startIcon={<DownloadIcon />} onClick={exportAsTXT} sx={{ color: '#9ea3b0', borderColor: 'rgba(255,255,255,0.12)' }}>TXT</Button>
        </ButtonGroup>
      </Box>

      {/* Grid container with Alpine Dark styling */}
      <div className="ag-theme-alpine-dark" style={{ height: '500px', width: '100%', borderRadius: '8px', overflow: 'hidden' }}>
        <AgGridReact
          rowData={rowData}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          pagination={true}
          paginationPageSize={15}
          onRowClicked={onRowClicked}
          rowSelection="single"
        />
      </div>

      {/* Raw Log Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          style: {
            backgroundColor: '#12141c',
            border: '1px solid rgba(255,255,255,0.1)',
            color: '#fff'
          }
        }}
      >
        <DialogTitle sx={{ borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', gap: 1 }}>
          <CodeIcon sx={{ color: '#00d2ff' }} /> Raw Log Inspector
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Typography variant="subtitle2" sx={{ color: '#9ea3b0', mb: 1 }}>
            Standard Structured Format:
          </Typography>
          <Box
            component="pre"
            sx={{
              p: 2,
              background: '#0a0b0d',
              border: '1px solid rgba(255,255,255,0.05)',
              borderRadius: 1,
              overflowX: 'auto',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '13px',
              color: '#a9b1d6'
            }}
          >
            {JSON.stringify(selectedLog, null, 2)}
          </Box>
        </DialogContent>
        <DialogActions sx={{ borderTop: '1px solid rgba(255,255,255,0.08)', p: 2 }}>
          <Button onClick={() => setModalOpen(false)} variant="contained" sx={{ backgroundColor: '#00d2ff', color: '#000', fontWeight: 'bold', '&:hover': { backgroundColor: '#00a8cc' } }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default LogGrid;
