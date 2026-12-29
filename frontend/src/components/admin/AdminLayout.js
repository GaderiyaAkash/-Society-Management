import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import './AdminLayout.css';

const AdminLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.info('Logged out successfully');
    navigate('/login');
  };

  const NAV = [
    { to: '/admin',             icon: '📊', label: 'Dashboard',           end: true },
    { to: '/admin/members',     icon: '👥', label: 'Members' },
    { to: '/admin/collections', icon: '💰', label: 'Monthly Collections' },
    { to: '/admin/loans',       icon: '🏦', label: 'Loans' },
    { to: '/admin/loan-repayment', icon: '💸', label: 'Loan Repayment' },
    { to: '/admin/fines',       icon: '⚠️',  label: 'Fines' },
    { to: '/admin/reports',     icon: '📈', label: 'Reports' },
    { to: '/admin/settings',    icon: '⚙️',  label: 'Settings' },
  ];

  return (
    <div className="admin-layout">
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <img src="/logo.svg" alt="Logo" className="sidebar-logo" />
          <h2>समाज सोसाइटी</h2>
          <p>Samaj Society</p>
        </div>

        <nav className="sidebar-nav">
          {NAV.map(({ to, icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-icon">{icon}</span>
              <span className="nav-text">{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <div className={`main-content ${sidebarOpen ? '' : 'sidebar-closed'}`}>
        {/* Top Header */}
        <header className="top-header">
          <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
            ☰
          </button>

          <div className="header-right">
            <div className="user-info">
              <span className="user-name">{user?.full_name || 'Admin'}</span>
              <span className="user-role">{user?.role}</span>
            </div>
            <button className="btn btn-danger btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
