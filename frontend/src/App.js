import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Public Pages
import HomePage from './components/home/HomePage';
import LoginPage from './components/auth/LoginPage';

// Admin Pages
import AdminLayout from './components/admin/AdminLayout';
import Dashboard from './components/admin/Dashboard';
import MemberList from './components/members/MemberList';
import MemberForm from './components/members/MemberForm';
import MemberDetails from './components/members/MemberDetails';
import MonthlyRegister from './components/collections/MonthlyRegister';
import LoanManagement from './components/loans/LoanManagement';
import FineManagement from './components/fines/FineManagement';
import Reports from './components/reports/Reports';
import WhatsAppLogs from './components/whatsapp/WhatsAppLogs';
import Settings from './components/admin/Settings';

// Context
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Admin Routes */}
            <Route path="/admin" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
              <Route index element={<Dashboard />} />
              <Route path="members" element={<MemberList />} />
              <Route path="members/add" element={<MemberForm />} />
              <Route path="members/edit/:id" element={<MemberForm />} />
              <Route path="members/:id" element={<MemberDetails />} />
              <Route path="collections" element={<MonthlyRegister />} />
              <Route path="loans" element={<LoanManagement />} />
              <Route path="fines" element={<FineManagement />} />
              <Route path="reports" element={<Reports />} />
              <Route path="whatsapp" element={<WhatsAppLogs />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            {/* Redirect unknown routes */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>

          <ToastContainer
            position="top-right"
            autoClose={3000}
            hideProgressBar={false}
            newestOnTop={false}
            closeOnClick
            rtl={false}
            pauseOnFocusLoss
            draggable
            pauseOnHover
          />
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;
