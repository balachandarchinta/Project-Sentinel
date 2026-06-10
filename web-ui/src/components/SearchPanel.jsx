import React, { useState } from 'react';
import {
  Box,
  TextField,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  Paper,
  Typography
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';

const SearchPanel = ({ onSearch, loading }) => {
  const [identifierType, setIdentifierType] = useState('correlationId');
  const [identifierValue, setIdentifierValue] = useState('');
  
  // Set default times (last 24 hours)
  const defaultStartTime = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
  const defaultEndTime = new Date().toISOString().slice(0, 16);
  
  const [startTime, setStartTime] = useState(defaultStartTime);
  const [endTime, setEndTime] = useState(defaultEndTime);
  const [logLevel, setLogLevel] = useState('ALL');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!identifierValue.trim()) return;

    // Convert local datetime inputs to standard UTC ISO-8601 strings
    const startIso = new Date(startTime).toISOString();
    const endIso = new Date(endTime).toISOString();

    const params = {
      [identifierType]: identifierValue.trim(),
      startTime: startIso,
      endTime: endIso,
    };

    if (logLevel !== 'ALL') {
      params.logLevel = logLevel;
    }

    onSearch(params);
  };

  return (
    <Paper sx={{ p: 3, mb: 3, background: 'rgba(18, 20, 28, 0.85)', border: '1px solid rgba(255,255,255,0.08)' }} className="glass-panel">
      <Typography variant="h6" sx={{ mb: 2, color: '#00d2ff', fontWeight: 600 }}>
        Distributed Log Search
      </Typography>
      <Box component="form" onSubmit={handleSubmit}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={3}>
            <FormControl fullWidth size="small">
              <InputLabel id="id-type-label" sx={{ color: '#9ea3b0' }}>Identifier Type</InputLabel>
              <Select
                labelId="id-type-label"
                value={identifierType}
                label="Identifier Type"
                onChange={(e) => setIdentifierType(e.target.value)}
                sx={{ 
                  color: '#fff', 
                  '.MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.15)' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#00d2ff' }
                }}
              >
                <MenuItem value="correlationId">Correlation ID</MenuItem>
                <MenuItem value="transactionId">Transaction ID</MenuItem>
                <MenuItem value="requestId">Request ID</MenuItem>
                <MenuItem value="employeeId">Employee ID</MenuItem>
                <MenuItem value="policyNumber">Policy Number</MenuItem>
                <MenuItem value="claimNumber">Claim Number</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          
          <Grid item xs={12} sm={3}>
            <TextField
              fullWidth
              size="small"
              label="Identifier Value"
              variant="outlined"
              value={identifierValue}
              onChange={(e) => setIdentifierValue(e.target.value)}
              required
              placeholder="e.g. ABC123"
              InputLabelProps={{ style: { color: '#9ea3b0' } }}
              InputProps={{ style: { color: '#fff' } }}
              sx={{
                '.MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.15)' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#00d2ff' }
              }}
            />
          </Grid>

          <Grid item xs={12} sm={2.5}>
            <TextField
              fullWidth
              size="small"
              label="Start Time"
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              InputLabelProps={{ shrink: true, style: { color: '#9ea3b0' } }}
              InputProps={{ style: { color: '#fff' } }}
              sx={{
                '.MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.15)' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#00d2ff' }
              }}
            />
          </Grid>

          <Grid item xs={12} sm={2.5}>
            <TextField
              fullWidth
              size="small"
              label="End Time"
              type="datetime-local"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              InputLabelProps={{ shrink: true, style: { color: '#9ea3b0' } }}
              InputProps={{ style: { color: '#fff' } }}
              sx={{
                '.MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.15)' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#00d2ff' }
              }}
            />
          </Grid>

          <Grid item xs={12} sm={1.5}>
            <FormControl fullWidth size="small">
              <InputLabel id="log-level-label" sx={{ color: '#9ea3b0' }}>Log Level</InputLabel>
              <Select
                labelId="log-level-label"
                value={logLevel}
                label="Log Level"
                onChange={(e) => setLogLevel(e.target.value)}
                sx={{ 
                  color: '#fff', 
                  '.MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,0.15)' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#00d2ff' }
                }}
              >
                <MenuItem value="ALL">ALL</MenuItem>
                <MenuItem value="DEBUG">DEBUG</MenuItem>
                <MenuItem value="INFO">INFO</MenuItem>
                <MenuItem value="WARN">WARN</MenuItem>
                <MenuItem value="ERROR">ERROR</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid item xs={12}>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
              <Button
                type="submit"
                variant="contained"
                disabled={loading}
                startIcon={<SearchIcon />}
                sx={{
                  background: 'linear-gradient(45deg, #00d2ff 30%, #00a8cc 90%)',
                  color: '#0a0b0d',
                  fontWeight: 600,
                  px: 4,
                  '&:hover': {
                    background: 'linear-gradient(45deg, #00a8cc 30%, #00d2ff 90%)',
                    boxShadow: '0 0 15px rgba(0,210,255,0.5)'
                  }
                }}
              >
                {loading ? 'Searching...' : 'Search Logs'}
              </Button>
            </Box>
          </Grid>
        </Grid>
      </Box>
    </Paper>
  );
};

export default SearchPanel;
