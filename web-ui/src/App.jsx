import {
  ThemeProvider,
  createTheme,
  CssBaseline,
  Box,
  Container,
  AppBar,
  Toolbar,
  Typography,
  Button,
  Tabs,
  Tab,
  TextField,
  Paper,
  Alert,
  List,
  ListItem,
  ListItemText,
  Divider,
  Grid
} from '@mui/material';
import React, { useState, useEffect } from 'react';
import { authService, logService } from './services/api';
import SearchPanel from './components/SearchPanel';
import LogGrid from './components/LogGrid';
import TimelineView from './components/TimelineView';
import HealthDashboard from './components/HealthDashboard';
import LogoutIcon from '@mui/icons-material/Logout';
import LockIcon from '@mui/icons-material/Lock';

// Global Error Boundary to prevent blank screens
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <Box sx={{ p: 4, color: '#ff6b6b', background: '#0a0b0d', minHeight: '100vh' }}>
          <Typography variant="h5" sx={{ fontWeight: 'bold', mb: 2 }}>
            Application Runtime Error Caught
          </Typography>
          <Typography variant="body1" sx={{ mb: 2, color: '#e4e6eb' }}>
            {this.state.error?.toString()}
          </Typography>
          <Box component="pre" sx={{ p: 2, background: '#12141c', borderRadius: 1, overflowX: 'auto', fontFamily: 'monospace', fontSize: '12px' }}>
            {this.state.error?.stack}
          </Box>
          <Button variant="contained" sx={{ mt: 2 }} onClick={() => window.location.reload()}>
            Reload Page
          </Button>
        </Box>
      );
    }
    return this.props.children;
  }
}

const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    background: {
      default: '#0a0b0d',
      paper: '#12141c',
    },
    primary: {
      main: '#00d2ff',
    },
    secondary: {
      main: '#9ea3b0',
    },
  },
  typography: {
    fontFamily: "'Inter', sans-serif",
  },
});

function App() {
  const [authenticated, setAuthenticated] = useState(authService.isAuthenticated());
  const [user, setUser] = useState(authService.getUser());
  const [activeTab, setActiveTab] = useState(0);
  
  // Login states
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');

  // Search states
  const [logs, setLogs] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Audit states
  const [auditLogs, setAuditLogs] = useState([]);

  useEffect(() => {
    if (authenticated && user.roles.includes('ROLE_ADMIN')) {
      fetchAuditLogs();
    }
  }, [authenticated, user]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      await authService.login(usernameInput, passwordInput);
      setAuthenticated(true);
      setUser(authService.getUser());
      setUsernameInput('');
      setUsernameInput('');
      setPasswordInput('');
    } catch (err) {
      setLoginError(err.response?.data?.message || 'Login failed. Please check credentials.');
    }
  };

  const handleLogout = () => {
    authService.logout();
    setAuthenticated(false);
    setUser({ username: '', roles: [] });
    setLogs([]);
  };

  const handleSearch = async (params) => {
    setSearchLoading(true);
    setSearchError('');
    try {
      const data = await logService.search(params);
      setLogs(data.results || []);
    } catch (err) {
      setSearchError(err.response?.data?.error || 'Search request failed.');
    } finally {
      setSearchLoading(false);
    }
  };

  const fetchAuditLogs = async () => {
    try {
      const data = await logService.getAuditLogs();
      setAuditLogs(data);
    } catch (err) {
      console.error("Failed to fetch audit logs", err);
    }
  };

  const isAdmin = user.roles.includes('ROLE_ADMIN');
  const isOpsOrAdmin = user.roles.includes('ROLE_OPERATIONS') || isAdmin;

  if (!authenticated) {
    return (
      <ErrorBoundary>
        <ThemeProvider theme={darkTheme}>
          <CssBaseline />
          <Box sx={{ 
            display: 'flex', 
            justifyContent: 'center', 
            alignItems: 'center', 
            height: '100vh', 
            background: 'radial-gradient(circle, #1b1e2b 0%, #0a0b0d 100%)' 
          }}>
            <Paper className="glass-panel" sx={{ 
              p: 4, 
              width: '100%', 
              maxWidth: '400px', 
              border: '1px solid rgba(255,255,255,0.08)' 
            }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', mb: 3 }}>
                <Box sx={{ p: 1.5, borderRadius: '50%', background: 'rgba(0, 210, 255, 0.1)', mb: 1.5 }}>
                  <LockIcon sx={{ color: '#00d2ff', fontSize: 32 }} />
                </Box>
                <Typography variant="h5" sx={{ fontWeight: 700, color: '#f8f9fa' }}>
                  Log Platform Login
                </Typography>
                <Typography variant="caption" sx={{ color: '#9ea3b0', mt: 0.5 }}>
                  Enter credentials (admin/admin123, support/support123)
                </Typography>
              </Box>

              {loginError && <Alert severity="error" sx={{ mb: 2 }}>{loginError}</Alert>}

              <form onSubmit={handleLogin}>
                <TextField
                  fullWidth
                  label="Username"
                  size="small"
                  margin="normal"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  required
                  InputLabelProps={{ style: { color: '#9ea3b0' } }}
                  InputProps={{ style: { color: '#fff' } }}
                />
                <TextField
                  fullWidth
                  label="Password"
                  type="password"
                  size="small"
                  margin="normal"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  required
                  InputLabelProps={{ style: { color: '#9ea3b0' } }}
                  InputProps={{ style: { color: '#fff' } }}
                />
                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  sx={{
                    mt: 3,
                    background: 'linear-gradient(45deg, #00d2ff 30%, #00a8cc 90%)',
                    color: '#0a0b0d',
                    fontWeight: 'bold',
                    '&:hover': {
                      background: 'linear-gradient(45deg, #00a8cc 30%, #00d2ff 90%)',
                    }
                  }}
                >
                  Sign In
                </Button>
              </form>
            </Paper>
          </Box>
        </ThemeProvider>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <ThemeProvider theme={darkTheme}>
        <CssBaseline />
        <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
          <AppBar position="static" sx={{ 
            background: 'rgba(18, 20, 28, 0.9)', 
            borderBottom: '1px solid rgba(255,255,255,0.05)', 
            backdropFilter: 'blur(10px)' 
          }}>
            <Toolbar>
              <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 700, letterSpacing: 0.5, color: '#f8f9fa' }}>
                📋 Distributed Log Platform
              </Typography>
              
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mr: 2 }}>
                <Typography variant="body2" sx={{ color: '#9ea3b0' }}>
                  User: <span style={{ color: '#00d2ff', fontWeight: 600 }}>{user.username}</span> ({user.roles[0]?.replace('ROLE_', '')})
                </Typography>
              </Box>
              
              <Button
                variant="outlined"
                size="small"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
                sx={{ 
                  color: '#ff6b6b', 
                  borderColor: 'rgba(255, 107, 107, 0.3)', 
                  '&:hover': { borderColor: '#ff6b6b', background: 'rgba(255, 107, 107, 0.05)' } 
                }}
              >
                Sign Out
              </Button>
            </Toolbar>
          </AppBar>

          <Box sx={{ borderBottom: 1, borderColor: 'rgba(255,255,255,0.05)', background: '#12141c' }}>
            <Container>
              <Tabs value={activeTab} onChange={(e, val) => setActiveTab(val)} textColor="primary" indicatorColor="primary">
                <Tab label="Search logs" sx={{ fontWeight: 600 }} />
                {isOpsOrAdmin && <Tab label="Agent health" sx={{ fontWeight: 600 }} />}
                {isAdmin && <Tab label="Security Audit logs" sx={{ fontWeight: 600 }} />}
              </Tabs>
            </Container>
          </Box>

          <Container sx={{ flexGrow: 1, py: 3 }}>
            {searchError && <Alert severity="error" sx={{ mb: 2 }}>{searchError}</Alert>}

            {activeTab === 0 && (
              <Box>
                <SearchPanel onSearch={handleSearch} loading={searchLoading} />
                
                {logs.length > 0 ? (
                  <Grid container spacing={3}>
                    <Grid item xs={12}>
                      <Paper className="glass-panel" sx={{ p: 2 }}>
                        <Typography variant="h6" sx={{ mb: 2, color: '#00d2ff', fontWeight: 600 }}>
                          Search Results ({logs.length})
                        </Typography>
                        <LogGrid rowData={logs} />
                      </Paper>
                    </Grid>
                    
                    <Grid item xs={12}>
                      <Paper className="glass-panel" sx={{ p: 2 }}>
                        <Typography variant="h6" sx={{ mb: 2, color: '#00d2ff', fontWeight: 600 }}>
                          Transaction Journey Timeline
                        </Typography>
                        <TimelineView logs={logs} />
                      </Paper>
                    </Grid>
                  </Grid>
                ) : (
                  !searchLoading && (
                    <Paper className="glass-panel" sx={{ p: 4, textAlign: 'center', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <Typography variant="body1" sx={{ color: '#9ea3b0' }}>
                        Execute a search using a Correlation ID or other business identifier to see logs.
                      </Typography>
                    </Paper>
                  )
                )}
              </Box>
            )}

            {activeTab === 1 && isOpsOrAdmin && (
              <HealthDashboard />
            )}

            {activeTab === 2 && isAdmin && (
              <Box>
                <Typography variant="h6" sx={{ mb: 2, color: '#00d2ff', fontWeight: 600 }}>
                  Platform Security Audit logs
                </Typography>
                <Paper className="glass-panel" sx={{ p: 2 }}>
                  <List sx={{ maxHeight: '500px', overflowY: 'auto' }}>
                    {auditLogs.map((log, index) => (
                      <Box key={index}>
                        <ListItem>
                          <ListItemText 
                            primary={
                              <Typography variant="body2" sx={{ fontFamily: 'monospace', color: '#f8f9fa' }}>
                                {log}
                              </Typography>
                            }
                          />
                        </ListItem>
                        {index < auditLogs.length - 1 && <Divider sx={{ borderColor: 'rgba(255,255,255,0.05)' }} />}
                      </Box>
                    ))}
                    {auditLogs.length === 0 && (
                      <Typography variant="body2" sx={{ color: '#9ea3b0', p: 2, textAlign: 'center' }}>
                        No audit logs found.
                      </Typography>
                    )}
                  </List>
                </Paper>
              </Box>
            )}
          </Container>
        </Box>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
