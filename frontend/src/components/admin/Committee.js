import React, { useState, useEffect } from 'react';
import apiClient from '../../services/api';
import { toast } from 'react-toastify';
import '../loans/Loans.css';

const EMPTY = {
  full_name: '', position: '', position_hi: '', position_gu: '',
  mobile: '', email: '', display_order: 0, is_active: true,
};

const Committee = () => {
  const [list, setList]       = useState([]);
  const [form, setForm]       = useState(EMPTY);
  const [editId, setEditId]   = useState(null);
  const [tab, setTab]         = useState('list');
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetchList(); }, []);

  const fetchList = async () => {
    try {
      const r = await apiClient.get('/admin/committee');
      setList(r.data.committee || []);
    } catch { toast.error('Failed to load committee'); }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.full_name || !form.position) {
      toast.error('Name and position are required'); return;
    }
    setLoading(true);
    try {
      if (editId) {
        await apiClient.put(`/admin/committee/${editId}`, form);
        toast.success('Member updated');
      } else {
        await apiClient.post('/admin/committee', form);
        toast.success('Member added');
      }
      setForm(EMPTY); setEditId(null); setTab('list'); fetchList();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Save failed');
    } finally { setLoading(false); }
  };

  const startEdit = (m) => {
    setForm({ full_name: m.full_name, position: m.position, position_hi: m.position_hi || '',
      position_gu: m.position_gu || '', mobile: m.mobile || '', email: m.email || '',
      display_order: m.display_order || 0, is_active: m.is_active });
    setEditId(m.id); setTab('add');
  };

  const toggleActive = async (id) => {
    try { await apiClient.post(`/admin/committee/${id}/toggle`); fetchList(); }
    catch { toast.error('Failed to update'); }
  };

  return (
    <div>
      <div className="page-header">
        <div><h1>🏛️ Committee Members</h1><p className="page-subtitle">Displayed on the homepage</p></div>
        <button className="btn btn-secondary" onClick={() => { setForm(EMPTY); setEditId(null); setTab('add'); }}>+ Add Member</button>
      </div>

      <div className="tabs">
        <button className={`tab ${tab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>Members</button>
        <button className={`tab ${tab === 'add' ? 'active' : ''}`} onClick={() => { setForm(EMPTY); setEditId(null); setTab('add'); }}>
          {editId ? 'Edit' : 'Add New'}
        </button>
      </div>

      {tab === 'list' && (
        <div className="card">
          {list.length === 0 ? <p className="text-muted">No committee members added yet.</p> : (
            <div className="table-container">
              <table className="table">
                <thead><tr><th>Order</th><th>Name</th><th>Position</th><th>Mobile</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {list.map(m => (
                    <tr key={m.id}>
                      <td>{m.display_order}</td>
                      <td><strong>{m.full_name}</strong></td>
                      <td>{m.position}</td>
                      <td>{m.mobile || '—'}</td>
                      <td><span className={`badge ${m.is_active ? 'badge-success' : 'badge-danger'}`}>{m.is_active ? 'Active' : 'Hidden'}</span></td>
                      <td>
                        <div className="action-btns">
                          <button className="btn btn-primary btn-sm" onClick={() => startEdit(m)}>Edit</button>
                          <button className={`btn btn-sm ${m.is_active ? 'btn-danger' : 'btn-success'}`} onClick={() => toggleActive(m.id)}>
                            {m.is_active ? 'Hide' : 'Show'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'add' && (
        <div className="card">
          <div className="card-header">{editId ? 'Edit Committee Member' : 'Add Committee Member'}</div>
          <form onSubmit={handleSave}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input className="form-control" value={form.full_name} onChange={e => setForm({...form, full_name: e.target.value})} required />
              </div>
              <div className="form-group">
                <label className="form-label">Position (English) *</label>
                <input className="form-control" value={form.position} onChange={e => setForm({...form, position: e.target.value})} placeholder="e.g. President" required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Position (Hindi)</label>
                <input className="form-control" value={form.position_hi} onChange={e => setForm({...form, position_hi: e.target.value})} placeholder="अध्यक्ष" />
              </div>
              <div className="form-group">
                <label className="form-label">Position (Gujarati)</label>
                <input className="form-control" value={form.position_gu} onChange={e => setForm({...form, position_gu: e.target.value})} placeholder="પ્રમુખ" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Mobile</label>
                <input className="form-control" value={form.mobile} onChange={e => setForm({...form, mobile: e.target.value})} maxLength={10} />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input type="email" className="form-control" value={form.email} onChange={e => setForm({...form, email: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Display Order</label>
                <input type="number" className="form-control" value={form.display_order} onChange={e => setForm({...form, display_order: Number(e.target.value)})} min={0} />
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-outline" onClick={() => { setTab('list'); setEditId(null); setForm(EMPTY); }}>Cancel</button>
              <button type="submit" className="btn btn-secondary" disabled={loading}>{loading ? 'Saving...' : editId ? 'Update' : 'Add Member'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Committee;
