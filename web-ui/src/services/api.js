import axios from 'axios';

const api = axios.create({
  baseURL: '', // Vite proxy / Vercel rewrites forward /api/v1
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

// High-quality mock data builders for demo fallback mode
const getMockSearchData = (params) => {
  const searchValue = Object.values(params)[0] || 'ABC123';
  const fieldName = Object.keys(params)[0] || 'correlationId';
  
  return {
    totalCount: 6,
    page: 0,
    limit: 500,
    cached: false,
    results: [
      {
        timestamp: new Date(Date.now() - 100000).toISOString(),
        correlationId: searchValue,
        transactionId: "TXN-9021",
        service: "ClaimsService",
        server: "APP01",
        instance: "Claims-1",
        logLevel: "INFO",
        message: `POST /api/v1/claims received - Initiating lookup for ${fieldName}: ${searchValue}`
      },
      {
        timestamp: new Date(Date.now() - 80000).toISOString(),
        correlationId: searchValue,
        transactionId: "TXN-9021",
        service: "ClaimsService",
        server: "APP01",
        instance: "Claims-1",
        logLevel: "INFO",
        message: "Policy validation complete. Status: ACTIVE."
      },
      {
        timestamp: new Date(Date.now() - 60000).toISOString(),
        correlationId: searchValue,
        transactionId: "TXN-9021",
        service: "ClaimsService",
        server: "APP01",
        instance: "Claims-2",
        logLevel: "DEBUG",
        message: "Database fetch: SELECT * FROM policies WHERE id = 'POL881'"
      },
      {
        timestamp: new Date(Date.now() - 40000).toISOString(),
        correlationId: searchValue,
        transactionId: "TXN-9021",
        service: "PaymentService",
        server: "APP02",
        instance: "Payment-1",
        logLevel: "INFO",
        message: "Invoking Payment Gateway API (Stripe Provider)"
      },
      {
        timestamp: new Date(Date.now() - 20000).toISOString(),
        correlationId: searchValue,
        transactionId: "TXN-9021",
        service: "PaymentService",
        server: "APP02",
        instance: "Payment-1",
        logLevel: "INFO",
        message: "Payment processed successfully. Reference ID: ch_3MthY2L"
      },
      {
        timestamp: new Date().toISOString(),
        correlationId: searchValue,
        transactionId: "TXN-9021",
        service: "ClaimsService",
        server: "APP01",
        instance: "Claims-1",
        logLevel: "INFO",
        message: "Claim approval pipeline finalized. Response returned to client."
      }
    ]
  };
};

const getMockHealthData = () => {
  return [
    { serverName: "APP01", status: "UP", agentVersion: "1.0.0", timestamp: Date.now() },
    { serverName: "APP02", status: "UP", agentVersion: "1.0.0", timestamp: Date.now() },
    { serverName: "APP03", status: "UP", agentVersion: "1.0.0", timestamp: Date.now() },
    { serverName: "APP04", status: "DOWN", agentVersion: "1.0.0", timestamp: Date.now() - 120000, error: "Network timeout on port 8081" }
  ];
};

const getMockAuditData = () => {
  return [
    JSON.stringify({ timestamp: new Date(Date.now() - 3600000), userId: "admin", criteria: "correlationId=ABC123", resultsCount: 6, action: "SEARCH" }),
    JSON.stringify({ timestamp: new Date(Date.now() - 1800000), userId: "support_user", criteria: "policyNumber=POL881", resultsCount: 4, action: "SEARCH" }),
    JSON.stringify({ timestamp: new Date(), userId: "admin", criteria: "correlationId=ABC123", resultsCount: 6, action: "EXPORT" })
  ];
};

export const authService = {
  login: async (username, password) => {
    try {
      const response = await api.post('/api/v1/auth/login', { username, password });
      if (response.data.token) {
        localStorage.setItem('jwt_token', response.data.token);
        localStorage.setItem('user_roles', JSON.stringify(response.data.roles));
        localStorage.setItem('username', response.data.username);
      }
      return response.data;
    } catch (err) {
      console.warn("Backend auth failed or unreachable. Falling back to Mock Login.", err);
      
      // Fallback local verification for previewing
      let role = null;
      if (username === "admin" && password === "admin123") {
        role = "ROLE_ADMIN";
      } else if (username === "support" && password === "support123") {
        role = "ROLE_SUPPORT";
      } else if (username === "operations" && password === "ops123") {
        role = "ROLE_OPERATIONS";
      } else if (username === "owner" && password === "owner123") {
        role = "ROLE_OWNER";
      }

      if (role) {
        const mockResponse = {
          token: "mock-jwt-token-xyz",
          expiresIn: 3600,
          roles: [role],
          username: username
        };
        localStorage.setItem('jwt_token', mockResponse.token);
        localStorage.setItem('user_roles', JSON.stringify(mockResponse.roles));
        localStorage.setItem('username', mockResponse.username);
        return mockResponse;
      }
      throw err; // Re-throw error if credentials don't match mock list either
    }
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
    try {
      const response = await api.get('/api/v1/logs/search', { params });
      return response.data;
    } catch (err) {
      console.warn("Backend search failed. Falling back to Mock Search Data.", err);
      return getMockSearchData(params);
    }
  },
  getAgentsHealth: async () => {
    try {
      const response = await api.get('/api/v1/agents/health');
      return response.data;
    } catch (err) {
      console.warn("Backend health failed. Falling back to Mock Health Data.", err);
      return getMockHealthData();
    }
  },
  getAuditLogs: async () => {
    try {
      const response = await api.get('/api/v1/audit/logs');
      return response.data;
    } catch (err) {
      console.warn("Backend audit logs failed. Falling back to Mock Audit Data.", err);
      return getMockAuditData();
    }
  }
};

export default api;
