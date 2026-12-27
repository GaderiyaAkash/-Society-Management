import React, { useState, useEffect } from 'react';
import { finesAPI, membersAPI, formatCurrency, formatDate, getMonthName } from '../../services/api';
import { toast } from 'react-toastify';
import '../loans/Loans.css';

const FineManagement = () => {
  const now = new Date();
  const [tab, setTab] = useState('add'); // 'add' | 'member'
  const [members, setMembers] = useState([]);

  const [form, setForm] = useState({
    member_id: '',
    fine_amount: '',
    fine_month: now.getMonth() + 1,
    fine_year: now.getFullYear(),
    reason: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const [selectedMember, setSelectedMember] = useState('');
  const [memberFines, setMemberFines] = useState([]);

  useEffect(() => {
    fetchMembers();
  }, []);

  const fetchMembers = async () => {
    try {
      const res = await membersAPI.getAll({ is_active: 'true' });
      setMembers(res.data.members || []);
    } catch {
      toast.error('Failed to load members');
    }
  };

  const fetchMemberFines = async (memberId) => {
    if (!memberId) {
      setMemberFines([]);
      return;
    }
    try {
      const res = await finesAPI.getMemberFines(memberId);
      setMemberFines(res.data.fines || []);
    } catch {
      toast.error('Failed to load fines');
    }
  };

  const handleAddFine = async (e) => {
    e.preventDefault();
    if (!form.member_id || !form.fine_amount || parseFloat(form.fine_amount) <= 0 || !form.reason) {
      toast.error('Please fill all required fields');
      return;
    }
    setSubmitting(true);
    try {
      await finesAPI.add({
        member_id: Number(form.member_id),
        fine_amount: parseFloat(form.fine_amount),
        fine_month: Number(form.fine_month),
        fine_year: Number(form.fine_year),
        reason: form.reason,
      });
      toast.success('Fine added successfully');
      setForm({
        member_id: '',
        fine_amount: '',
        fine_month: now.getMonth() + 1,
        fine_year: now.getFullYear(),
        reason: '',
      });
      if (selectedMember) fetchMemberFines(selectedMember);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to add fine');
    } finally {
      setSubmitting(false);
    }
  };

  const months = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: getMonthName(i + 1) }));
  const years = Array.from({ length: 10 }, (_, i) => now.getFullYear() - 5 + i);
  const selectedMemberObj = members.find((m) => String(m.id) === String(selectedMember));

  return (
    <div className="fine-management">
      <div className="page-header">
        <div>
          <h1>⚠️ Fine Management</h1>
          <p className="page-subtitle">Add and track member fines</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab ${tab === 'add' ? 'active' : ''}`} onClick={() => setTab('add')}>
          Add Fine
        </button>
        <button className={`tab ${tab === 'member' ? 'active' : ''}`} onClick={() => setTab('member')}>
          Member Fines
        </button>
      </div>

      {tab === 'add' && (
        <div className="card">
          <div className="card-header">Add Fine to Member</div>
          <form onSubmit={handleAddFine} className="loan-form">
            <div className="form-group">
              <label className="form-label">Member *</label>
              <select
                className="form-control"
                value={form.member_id}
                onChange={(e) => setForm({ ...form, member_id: e.target.value })}
                required
              >
                <option value="">Select member...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.member_id} — {m.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Fine Amount (₹) *</label>
                <input
                  type="number"
                  className="form-control"
                  min="1"
                  step="0.01"
                  value={form.fine_amount}
                  onChange={(e) => setForm({ ...form, fine_amount: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">For Month *</label>
                <select
                  className="form-control"
                  value={form.fine_month}
                  onChange={(e) => setForm({ ...form, fine_month: e.target.value })}
                  required
                >
                  {months.map((m) => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Year *</label>
                <select
                  className="form-control"
                  value={form.fine_year}
                  onChange={(e) => setForm({ ...form, fine_year: e.target.value })}
                  required
                >
                  {years.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Reason *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="e.g. Late payment"
                  required
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : 'Add Fine'}
            </button>
          </form>
        </div>
      )}

      {tab === 'member' && (
        <div className="card">
          <div className="card-header">Member Fines</div>
          <div className="form-group">
            <label className="form-label">Select Member</label>
            <select
              className="form-control"
              value={selectedMember}
              onChange={(e) => {
                setSelectedMember(e.target.value);
                fetchMemberFines(e.target.value);
              }}
            >
              <option value="">Select member...</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.member_id} — {m.full_name}
                </option>
              ))}
            </select>
          </div>

          {memberFines.length > 0 && (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>For Month</th>
                    <th>Amount</th>
                    <th>Reason</th>
                    <th>Applied Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {memberFines.map((f) => (
                    <tr key={f.id}>
                      <td>{getMonthName(f.fine_month)} {f.fine_year}</td>
                      <td className="currency">{formatCurrency(f.fine_amount)}</td>
                      <td>{f.reason}</td>
                      <td>{formatDate(f.applied_date)}</td>
                      <td>
                        <span className={`badge ${f.is_paid ? 'badge-success' : 'badge-danger'}`}>
                          {f.is_paid ? 'Paid' : 'Unpaid'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {selectedMember && memberFines.length === 0 && (
            <p className="text-muted">No fines for {selectedMemberObj?.full_name}.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default FineManagement;
