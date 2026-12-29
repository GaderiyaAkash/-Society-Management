/**
 * API Service for Samaj Society Management System
 * Centralized API calls to backend
 */
import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || '/api';

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRequest = error.config?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && !isAuthRequest) {
      // Unauthorized - redirect to login
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ==================== AUTH API ====================
export const authAPI = {
  login: (credentials) => apiClient.post('/auth/login', credentials),
  logout: () => apiClient.post('/auth/logout'),
  getCurrentUser: () => apiClient.get('/auth/me'),
  changePassword: (passwords) => apiClient.post('/auth/change-password', passwords),
};

// ==================== MEMBERS API ====================
export const membersAPI = {
  getAll: (params) => apiClient.get('/members', { params }),
  getById: (id) => apiClient.get(`/members/${id}`),
  create: (data) => apiClient.post('/members/add', data),
  update: (id, data) => apiClient.put(`/members/${id}`, data),
  delete: (id) => apiClient.delete(`/members/${id}`),
  toggleStatus: (id) => apiClient.post(`/members/${id}/toggle-status`),
};

// ==================== COLLECTIONS API ====================
export const collectionsAPI = {
  getMonthlyRegister: (month, year) => apiClient.get(`/collections/monthly/${month}/${year}`),
  recordPayment: (data) => apiClient.post('/collections/record-payment', data),
  addFine: (data) => apiClient.post('/collections/add-fine', data),
  addLoanRepayment: (data) => apiClient.post('/collections/add-loan-repayment', data),
  createMonth: (data) => apiClient.post('/collections/create-month', data),
};

// ==================== LOANS API ====================
export const loansAPI = {
  giveLoan: (data) => apiClient.post('/loans/give-loan', data),
  repayLoan: (data) => apiClient.post('/loans/repay-loan', data),
  getMemberLoans: (memberId) => apiClient.get(`/loans/member/${memberId}`),
  getOutstandingLoans: () => apiClient.get('/loans/outstanding'),
};

// ==================== FINES API ====================
export const finesAPI = {
  add: (data) => apiClient.post('/fines/add', data),
  getMemberFines: (memberId) => apiClient.get(`/fines/member/${memberId}`),
};

// ==================== DASHBOARD API ====================
export const dashboardAPI = {
  getSummary: () => apiClient.get('/dashboard/summary'),
};

// ==================== REPORTS API ====================
export const reportsAPI = {
  getMonthlyReport: (month, year) => apiClient.get(`/reports/monthly/${month}/${year}`),
  getYearlyReport: (year) => apiClient.get(`/reports/yearly/${year}`),
  getMemberStatement: (memberId) => apiClient.get(`/reports/member/${memberId}`),
  getPendingPayments: () => apiClient.get('/reports/pending-payments'),
};

// ==================== WHATSAPP API ====================
export const whatsappAPI = {
  getLogs: (params) => apiClient.get('/whatsapp/logs', { params }),
  sendCustomMessage: (data) => apiClient.post('/whatsapp/send-custom', data),
  retryMessage: (logId) => apiClient.post(`/whatsapp/retry/${logId}`),
};

// ==================== PUBLIC API ====================
export const publicAPI = {
  getSocietyInfo: () => apiClient.get('/public/society-info'),
  getCommittee: () => apiClient.get('/public/committee'),
  getAnnouncements: () => apiClient.get('/public/announcements'),
  getEvents: () => apiClient.get('/public/events'),
};

// ==================== HELPER FUNCTIONS ====================
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(amount);
};

export const formatDate = (dateString) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
};

export const getMonthName = (month, language = 'en') => {
  const months = {
    en: ['January', 'February', 'March', 'April', 'May', 'June', 
         'July', 'August', 'September', 'October', 'November', 'December'],
    hi: ['जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 
         'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
    gu: ['જાન્યુઆરી', 'ફેબ્રુઆરી', 'માર્ચ', 'એપ્રિલ', 'મે', 'જૂન', 
         'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર'],
  };
  return months[language]?.[month - 1] || months.en[month - 1];
};

export const getPaymentStatusBadge = (status) => {
  const badges = {
    paid: { class: 'badge-success', text: 'Paid' },
    partial: { class: 'badge-warning', text: 'Partial' },
    pending: { class: 'badge-danger', text: 'Pending' },
  };
  return badges[status] || badges.pending;
};

export default apiClient;
