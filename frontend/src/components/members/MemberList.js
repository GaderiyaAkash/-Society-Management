import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { membersAPI, formatCurrency } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import './Members.css';

const MemberList = () => {
  const { user } = useAuth();
  const [members, setMembers]     = useState([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [filterActive, setFilter] = useState('all');
  const [confirmId, setConfirmId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => { fetchMembers(); }, []);

  const fetchMembers = async (params = {}) => {
    setLoading(true);
    try {
      const res = await membersAPI.getAll(params);
      setMembers(res.data.members || []);
    } catch {
      toast.error('Failed to load members');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchMembers({ search, is_active: filterActive === 'all' ? undefined : filterActive === 'active' });
  };

  const handleToggle = async (id) => {
    try {
      const res = await membersAPI.toggleStatus(id);
      toast.success(res.data.message);
      setMembers((prev) =>
        prev.map((m) => m.id === id ? { ...m, is_active: res.data.is_active } : m)
      );
    } catch {
      toast.error('Failed to change status');
    } finally {
      setConfirmId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    try {
      await membersAPI.delete(deleteTarget.id);
      setMembers((prev) => prev.filter((member) => member.id !== deleteTarget.id));
      toast.success('Member and linked records deleted permanently');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete member');
    } finally {
      setDeleteTarget(null);
    }
  };

  const filtered = members.filter((m) => {
    const matchSearch =
      m.full_name.toLowerCase().includes(search.toLowerCase()) ||
      m.member_id.toLowerCase().includes(search.toLowerCase()) ||
      m.mobile.includes(search);
    const matchActive =
      filterActive === 'all' ||
      (filterActive === 'active' && m.is_active) ||
      (filterActive === 'inactive' && !m.is_active);
    return matchSearch && matchActive;
  });

  return (
    <div className="members-page">
      <div className="page-header">
        <div>
          <h1>👥 Members</h1>
          <p className="page-subtitle">{members.filter((m) => m.is_active).length} active members</p>
        </div>
        <Link to="/admin/members/add" className="btn btn-secondary">+ Add Member</Link>
      </div>

      {/* Filters */}
      <div className="card filter-bar">
        <form className="filter-row" onSubmit={handleSearch}>
          <input
            className="form-control"
            placeholder="Search by name, ID or mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-control"
            value={filterActive}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All Members</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
          <button type="submit" className="btn btn-primary">Search</button>
          <button type="button" className="btn btn-outline" onClick={() => { setSearch(''); setFilter('all'); fetchMembers(); }}>
            Reset
          </button>
        </form>
      </div>

      {/* Table */}
      <div className="card table-card">
        {loading ? (
          <div className="spinner" />
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <p>No members found</p>
            <Link to="/admin/members/add" className="btn btn-primary mt-2">Add First Member</Link>
          </div>
        ) : (
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Member ID</th>
                  <th>Name</th>
                  <th>Mobile</th>
                  <th>WhatsApp</th>
                  <th>Joining Date</th>
                  <th>Total Paid</th>
                  <th>Pending</th>
                  <th>Loan</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m, idx) => (
                  <tr key={m.id}>
                    <td>{idx + 1}</td>
                    <td className="member-code">{m.member_id}</td>
                    <td className="font-bold">{m.full_name}</td>
                    <td>{m.mobile}</td>
                    <td>{m.whatsapp_number || '-'}</td>
                    <td>{m.joining_date || '-'}</td>
                    <td className="text-success">{formatCurrency(m.total_paid || 0)}</td>
                    <td className={m.total_pending > 0 ? 'text-danger' : ''}>
                      {formatCurrency(m.total_pending || 0)}
                    </td>
                    <td className={m.remaining_loan > 0 ? 'text-warning' : ''}>
                      {formatCurrency(m.remaining_loan || 0)}
                    </td>
                    <td>
                      <span className={`badge ${m.is_active ? 'badge-success' : 'badge-danger'}`}>
                        {m.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="action-btns">
                        <Link to={`/admin/members/${m.id}`} className="btn btn-outline btn-sm">View</Link>
                        <Link to={`/admin/members/edit/${m.id}`} className="btn btn-primary btn-sm">Edit</Link>
                        <button
                          className={`btn btn-sm ${m.is_active ? 'btn-danger' : 'btn-success'}`}
                          onClick={() => setConfirmId(m.id)}
                        >
                          {m.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                        {['super_admin', 'admin'].includes(user?.role) && (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => setDeleteTarget(m)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm toggle dialog */}
      {confirmId && (
        <div className="modal-overlay" onClick={() => setConfirmId(null)}>
          <div className="modal confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Confirm Status Change</h3>
              <button className="modal-close" onClick={() => setConfirmId(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p>Are you sure you want to change this member's status?</p>
              <div className="confirm-actions">
                <button className="btn btn-outline" onClick={() => setConfirmId(null)}>Cancel</button>
                <button className="btn btn-primary" onClick={() => handleToggle(confirmId)}>Confirm</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Delete Member Permanently?</h3>
              <button className="modal-close" onClick={() => setDeleteTarget(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p>
                Delete {deleteTarget.full_name} ({deleteTarget.member_id}) and all linked
                collection, loan, fine, and WhatsApp history? This cannot be undone.
              </p>
              <div className="confirm-actions">
                <button className="btn btn-outline" onClick={() => setDeleteTarget(null)}>Cancel</button>
                <button className="btn btn-danger" onClick={handleDelete}>Delete Permanently</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MemberList;
