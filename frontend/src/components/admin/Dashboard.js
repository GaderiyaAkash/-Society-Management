import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI, formatCurrency, getMonthName } from '../../services/api';
import { toast } from 'react-toastify';
import './Dashboard.css';

const StatCard = ({ title, value, subtitle, icon, color }) => (
  <div className={`stat-card stat-card--${color}`}>
    <div className="stat-icon">{icon}</div>
    <div className="stat-body">
      <p className="stat-title">{title}</p>
      <p className="stat-value">{value}</p>
      {subtitle && <p className="stat-subtitle">{subtitle}</p>}
    </div>
  </div>
);

const Dashboard = () => {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const now = new Date();

  useEffect(() => {
    fetchSummary();
  }, []);

  const fetchSummary = async () => {
    try {
      const res = await dashboardAPI.getSummary();
      setSummary(res.data);
    } catch (err) {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="spinner" />;

  const s = summary?.society_summary || {};
  const cm = summary?.current_month || {};

  return (
    <div className="dashboard">
      <div className="page-header">
        <h1>Admin Dashboard</h1>
        <p className="page-subtitle">
          {getMonthName(now.getMonth() + 1)} {now.getFullYear()} — Society Overview
        </p>
      </div>

      {/* Summary Stats */}
      <div className="stats-grid">
        <StatCard
          title="Active Members"
          value={s.active_members || 0}
          icon="👥"
          color="navy"
        />
        <StatCard
          title="Total Cash Collected"
          value={formatCurrency(s.total_cash_collected || 0)}
          subtitle="All time"
          icon="💵"
          color="green"
        />
        <StatCard
          title="Pending Collection"
          value={formatCurrency(s.total_pending_collection || 0)}
          icon="⏳"
          color="orange"
        />
        <StatCard
          title="Total Fine Collected"
          value={formatCurrency(s.total_fine_collected || 0)}
          icon="⚠️"
          color="yellow"
        />
        <StatCard
          title="Total Loan Given"
          value={formatCurrency(s.total_loans_given || 0)}
          icon="🏦"
          color="blue"
        />
        <StatCard
          title="Loan Repaid"
          value={formatCurrency(s.total_loans_repaid || 0)}
          icon="✅"
          color="green"
        />
        <StatCard
          title="Loan Outstanding"
          value={formatCurrency(s.total_loan_outstanding || 0)}
          icon="🔴"
          color="red"
        />
        <StatCard
          title="Unpaid Fines"
          value={formatCurrency(s.unpaid_fines || 0)}
          icon="📋"
          color="yellow"
        />
      </div>

      {/* Current Month Panel */}
      <div className="dashboard-row">
        <div className="card current-month-card">
          <div className="card-header">
            📅 Current Month: {getMonthName(now.getMonth() + 1)} {now.getFullYear()}
          </div>
          <div className="month-stats">
            <div className="month-stat">
              <span className="month-stat-label">Total Members</span>
              <span className="month-stat-value">{cm.total_members || 0}</span>
            </div>
            <div className="month-stat">
              <span className="month-stat-label">Expected</span>
              <span className="month-stat-value currency">
                {formatCurrency(cm.total_expected || 0)}
              </span>
            </div>
            <div className="month-stat">
              <span className="month-stat-label">Collected</span>
              <span className="month-stat-value text-success">
                {formatCurrency(cm.total_collected || 0)}
              </span>
            </div>
            <div className="month-stat">
              <span className="month-stat-label">Pending</span>
              <span className="month-stat-value text-danger">
                {formatCurrency(cm.total_pending || 0)}
              </span>
            </div>
            <div className="month-stat">
              <span className="month-stat-label">Paid</span>
              <span className="month-stat-value text-success">{cm.paid_count || 0}</span>
            </div>
            <div className="month-stat">
              <span className="month-stat-label">Unpaid</span>
              <span className="month-stat-value text-danger">{cm.pending_count || 0}</span>
            </div>
          </div>
          {typeof cm.collection_rate === 'number' && (
            <div className="progress-section">
              <div className="progress-label">
                <span>Collection Rate</span>
                <span>{cm.collection_rate?.toFixed(1)}%</span>
              </div>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(cm.collection_rate, 100)}%` }}
                />
              </div>
            </div>
          )}
          <div className="card-footer-actions">
            <Link to="/admin/collections" className="btn btn-primary btn-sm">
              View Monthly Register
            </Link>
          </div>
        </div>

        {/* Recent WhatsApp Activity */}
        <div className="card whatsapp-card">
          <div className="card-header">📱 Recent WhatsApp Activity</div>
          {summary?.recent_whatsapp?.length > 0 ? (
            <div className="activity-list">
              {summary.recent_whatsapp.slice(0, 8).map((log) => (
                <div key={log.id} className="activity-item">
                  <span className={`activity-dot dot-${log.status}`} />
                  <div className="activity-body">
                    <span className="activity-type">{log.message_type}</span>
                    <span className={`badge badge-${log.status === 'sent' ? 'success' : 'danger'}`}>
                      {log.status}
                    </span>
                  </div>
                  <span className="activity-time">
                    {log.created_at ? new Date(log.created_at).toLocaleDateString('en-IN') : ''}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted" style={{ padding: '1rem' }}>No recent activity</p>
          )}
          <div className="card-footer-actions">
            <Link to="/admin/whatsapp" className="btn btn-outline btn-sm">
              View All Logs
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card">
        <div className="card-header">⚡ Quick Actions</div>
        <div className="quick-actions">
          <Link to="/admin/members/add" className="quick-action">
            <span className="quick-icon">➕</span>
            <span>Add Member</span>
          </Link>
          <Link to="/admin/collections" className="quick-action">
            <span className="quick-icon">💰</span>
            <span>Record Payment</span>
          </Link>
          <Link to="/admin/loans" className="quick-action">
            <span className="quick-icon">🏦</span>
            <span>Give Loan</span>
          </Link>
          <Link to="/admin/fines" className="quick-action">
            <span className="quick-icon">⚠️</span>
            <span>Add Fine</span>
          </Link>
          <Link to="/admin/reports" className="quick-action">
            <span className="quick-icon">📈</span>
            <span>View Reports</span>
          </Link>
          <Link to="/admin/whatsapp" className="quick-action">
            <span className="quick-icon">📱</span>
            <span>Send Message</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
