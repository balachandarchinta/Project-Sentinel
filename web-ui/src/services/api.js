import axios from 'axios';

const api = axios.create({
  baseURL: '', // Left empty since proxy in Vite handles forwarding /api/v1
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('jwt_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export const authService = {
  login: async (username, password) => {
    const response = await api.post('/api/v1/auth/login', { username, password });
    if (response.data.token) {
      localStorage.setItem('jwt_token', response.data.token);
      localStorage.setItem('user_roles', JSON.stringify(response.data.roles));
      localStorage.setItem('username', response.data.username);
    }
    return response.data;
  },
  logout: () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user_roles');
    localStorage.removeItem('username');
  },
  getUser: () => {
    const username = localStorage.getItem('username');
    const rolesStr = localStorage.getItem('user_roles');
    return {
      username: username || '',
      roles: rolesStr ? JSON.parse(rolesStr) : [],
    };
  },
  isAuthenticated: () => {
    return !!localStorage.getItem('jwt_token');
  }
};

export const logService = {
  search: async (params) => {
    const response = await api.get('/api/v1/logs/search', { params });
    return response.data;
  },
  getAgentsHealth: async () => {
    const response = await api.get('/api/v1/agents/health');
    return response.data;
  },
  getAuditLogs: async () => {
    const response = await api.get('/api/v1/audit/logs');
    return response.data;
  }
};

export default api;
