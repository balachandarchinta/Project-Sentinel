import React from 'react';
import { Box, Typography, Paper } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import InfoIcon from '@mui/icons-material/Info';
import WarningIcon from '@mui/icons-material/Warning';

const TimelineView = ({ logs }) => {
  if (!logs || logs.length === 0) {
    return (
      <Box sx={{ py: 4, textAlign: 'center' }}>
        <Typography variant="body1" sx={{ color: '#9ea3b0' }}>
          No records to display on timeline. Run a search to populate.
        </Typography>
      </Box>
    );
  }

  const getLevelIcon = (level) => {
    switch (level) {
      case 'ERROR':
        return <ErrorIcon sx={{ color: '#ff6b6b' }} />;
      case 'WARN':
        return <WarningIcon sx={{ color: '#fcc419' }} />;
      case 'INFO':
        return <CheckCircleIcon sx={{ color: '#51cf66' }} />;
      default:
        return <InfoIcon sx={{ color: '#00d2ff' }} />;
    }
  };

  return (
    <Box sx={{ 
      position: 'relative', 
      pl: 4, 
      py: 2, 
      '&::before': { 
        content: '""', 
        position: 'absolute', 
        left: '15px', 
        top: '0', 
        bottom: '0', 
        width: '2px', 
        backgroundColor: 'rgba(255,255,255,0.08)' 
      } 
    }}>
      {logs.map((log, index) => {
        const timeStr = new Date(log.timestamp).toLocaleTimeString();
        return (
          <Box key={index} sx={{ position: 'relative', mb: 3 }}>
            {/* Dot Node */}
            <Box sx={{ 
              position: 'absolute', 
              left: '-33px', 
              top: '2px', 
              backgroundColor: '#0d0e12', 
              borderRadius: '50%', 
              padding: '2px', 
              zIndex: 2 
            }}>
              {getLevelIcon(log.logLevel)}
            </Box>

            {/* Content Container */}
            <Paper className="glass-panel" sx={{ 
              p: 2, 
              background: 'rgba(18, 20, 28, 0.7)', 
              border: '1px solid rgba(255, 255, 255, 0.05)', 
              borderRadius: '8px' 
            }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="caption" sx={{ color: '#00d2ff', fontFamily: 'monospace', fontWeight: 'bold' }}>
                  {timeStr}
                </Typography>
                <Typography variant="caption" sx={{ 
                  color: '#9ea3b0', 
                  backgroundColor: 'rgba(255,255,255,0.05)', 
                  px: 1, 
                  py: 0.5, 
                  borderRadius: '4px' 
                }}>
                  {log.server} | {log.instance} | {log.service}
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ color: '#f8f9fa', fontFamily: 'monospace' }}>
                {log.message}
              </Typography>
            </Paper>
          </Box>
        );
      })}
    </Box>
  );
};

export default TimelineView;
