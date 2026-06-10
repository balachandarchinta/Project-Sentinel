import React, { useState, useEffect } from 'react';
import { Box, Card, CardContent, Grid, Typography, CircularProgress } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import StorageIcon from '@mui/icons-material/Storage';
import { logService } from '../services/api';

const HealthDashboard = () => {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHealth = async () => {
      try {
        const data = await logService.getAgentsHealth();
        setAgents(data);
      } catch (err) {
        console.error("Failed to fetch health data", err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchHealth();
    const interval = setInterval(fetchHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ py: 2 }}>
      <Typography variant="h6" sx={{ mb: 3, color: '#00d2ff', fontWeight: 600 }}>
        Log Agent Connection Health
      </Typography>
      <Grid container spacing={3}>
        {agents.map((agent, index) => {
          const isUp = agent.status === 'UP';
          return (
            <Grid item xs={12} sm={6} md={4} key={index}>
              <Card sx={{ 
                background: 'rgba(18, 20, 28, 0.85)', 
                border: '1px solid rgba(255,255,255,0.08)', 
                color: '#fff' 
              }} className="glass-panel hover-scale">
                <CardContent>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <StorageIcon sx={{ color: isUp ? '#00d2ff' : '#9ea3b0' }} />
                      <Typography variant="h6" sx={{ fontWeight: 600 }}>
                        {agent.serverName || 'Unknown Agent'}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      {isUp ? (
                        <>
                          <CheckCircleIcon sx={{ color: '#51cf66' }} />
                          <Typography variant="caption" sx={{ color: '#51cf66', fontWeight: 'bold' }}>UP</Typography>
                        </>
                      ) : (
                        <>
                          <CancelIcon sx={{ color: '#ff6b6b' }} />
                          <Typography variant="caption" sx={{ color: '#ff6b6b', fontWeight: 'bold' }}>DOWN</Typography>
                        </>
                      )}
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Typography variant="body2" sx={{ color: '#9ea3b0' }}>
                      Version: <span style={{ color: '#fff', fontFamily: 'monospace' }}>{agent.agentVersion || '1.0.0'}</span>
                    </Typography>
                    <Typography variant="body2" sx={{ color: '#9ea3b0' }}>
                      Last Ping: <span style={{ color: '#fff', fontFamily: 'monospace' }}>
                        {agent.timestamp ? new Date(agent.timestamp).toLocaleTimeString() : 'N/A'}
                      </span>
                    </Typography>
                    
                    {agent.error && (
                      <Typography variant="caption" sx={{ color: '#ff6b6b', mt: 1, fontFamily: 'monospace' }}>
                        Error: {agent.error}
                      </Typography>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>
    </Box>
  );
};

export default HealthDashboard;
