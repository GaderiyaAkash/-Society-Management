import React, { useState, useEffect, useCallback } from 'react';
import { whatsappAPI, membersAPI, formatDate, getMonthName } from '../../services/api';
import { toast } from 'react-toastify';
import '../loans/Loans.css';
import '../collections/Modal.css';
import './WhatsAppLogs.css';

const WhatsAppLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  // Send message modal
  const [showModal, setShowModal] = useState(false);
  const [members, setMembers] = useState([]);
  const [msgForm, setMsgForm] = useState({ member_id: '', message: '' });
  const [sending, setSending] = useState(false);
  const [retrying, setRetrying] = useState(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const res = await whatsappAPI.getLogs(params);
      setLogs(res.data.logs || []);
    } catch {
      toast.error('Failed to load WhatsApp logs');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const openModal = async () => {
    setShowModal(true);
    if (members.length === 0) {
      try {
        const res = await membersAPI.getAll({ is_active: 'true' });
        setMembers(res.data.members || []);
      } catch {
        toast.error('Failed to load members');
      }
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!msgForm.member_id || !msgForm.message.trim()) {
      toast.error('Please select a member and enter a message');
      return;
    }
    setSending(true);
    try {
      const res = await whatsappAPI.sendCustomMessage({
        member_id: Number(msgForm.member_id),
        message: msgForm.message,
      });
      if (res.data.success) {
        toast.success('WhatsApp message sent');
        setShowModal(false);
        setMsgForm({ member_id: '', message: '' });
        fetchLogs();
      } else {
        toast.error(res.data.error || 'Failed to send message');
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const handleRetry = async (logId) => {
    setRetrying(logId);
    try {
      const res = await whatsappAPI.retryMessage(logId);
      if (res.data.success) {
        toast.success('Message sent');
      } else {
        toast.error(res.data.message || 'Retry failed');
      }
      fetchLogs();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Retry failed');
    } finally {
      setRetrying(null);
    }
  };

  const statusBadge = (status) => {
    const map = {
      sent: 'badge-success',
      delivered: 'badge-info',
      failed: 'badge-danger',
      pending: 'badge-warning',
    };
    return <span className={`badge ${map[status] || 'badge-warning'}`}>{status}</span>;
  };

  return (
    <div className="whatsapp-logs">
      <div className="page-header">
        <div>
          <h1>📱 WhatsApp Logs</h1>
          <p className="page-subtitle">Message delivery history and status</p>
        </div>
        <button className="btn btn-primary" onClick={openModal}>
          + Send Message
        </button>
      </div>

      <div className="card">
        <div className="filter-row">
          <div className="form-group">
            <label className="form-label">Filter by Status</label>
            <select
              className="form-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All</option>
              <option value="sent">Sent</option>
              <option value="delivered">Delivered</option>
              <option value="failed">Failed</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="spinner" />
        ) : logs.length === 0 ? (
          <p className="text-muted">No WhatsApp messages found.</p>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Member</th>
                  <th>Type</th>
                  <th>Number</th>
                  <th>Month</th>
                  <th>Status</th>
                  <th>Error</th>
                  <th>Retries</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>{formatDate(log.created_at)}</td>
                    <td>{log.member_id || '-'}</td>
                    <td>{log.message_type}</td>
                    <td>{log.whatsapp_number}</td>
                    <td>
                      {log.collection_month && log.collection_year
                        ? `${getMonthName(log.collection_month)} ${log.collection_year}`
                        : '-'}
                    </td>
                    <td>{statusBadge(log.status)}</td>
                    <td className="error-cell" title={log.error_message || ''}>
                      {log.error_message ? log.error_message.slice(0, 40) : '-'}
                    </td>
                    <td>{log.retry_count}</td>
                    <td>
                      {log.status === 'failed' && (
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => handleRetry(log.id)}
                          disabled={retrying === log.id}
                        >
                          {retrying === log.id ? '...' : 'Retry'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Send WhatsApp Message</h3>
                <p>Send a custom message to any member</p>
              </div>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSend}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Member *</label>
                  <select
                    className="form-control"
                    value={msgForm.member_id}
                    onChange={(e) => setMsgForm({ ...msgForm, member_id: e.target.value })}
                    required
                  >
                    <option value="">Select member...</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.member_id} — {m.full_name} ({m.mobile})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Message *</label>
                  <textarea
                    className="form-control"
                    rows="5"
                    value={msgForm.message}
                    onChange={(e) => setMsgForm({ ...msgForm, message: e.target.value })}
                    placeholder="Type your message in Hindi, Gujarati or English..."
                    required
                  />
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={sending}>
                    {sending ? 'Sending...' : 'Send WhatsApp'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default WhatsAppLogs;
