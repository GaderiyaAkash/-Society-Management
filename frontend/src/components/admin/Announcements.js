import React, { useState, useEffect } from 'react';
import apiClient from '../../services/api';
import { toast } from 'react-toastify';
import '../loans/Loans.css';

const EMPTY = {
  title: '', title_hi: '', title_gu: '',
  content: '', content_hi: '', content_gu: '',
  announcement_date: new Date().toISOString().split('T')[0],
  expiry_date: '', is_active: true,
};

const Announcements = () => {
  const [list, setList]       = useState([]);
  const [form, setForm]       = useState(EMPTY);
  const [editId, setEditId]   = useState(null);
  const [tab, setTab]         = useState('list');
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetchList(); }, []);

  const fetchList = async () => {
    try {
      const r = await apiClient.get('/admin/announcements');
      setList(r.data.announcements || []);
    } catch { toast.error('Failed to load announcements'); }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title || !form.content || !form.announcement_date) {
      toast.error('Title, content and date are required');
      return;
    }
    setLoading(true);
    try {
      if (editId) {
        await apiClient.put(`/admin/announcements/${editId}`, form);
        toast.success('Announcement updated');
      } else {
        await apiClient.post('/admin/announcements', form);
        toast.success('Announcement added');
      }
      setForm(EMPTY); setEditId(null); setTab('list'); fetchList();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Save failed');
    } finally { setLoading(false); }
  };

  const startEdit = (a) => {
    setForm({
      title: a.title, title_hi: a.title_hi || '', title_gu: a.title_gu || '',
      content: a.content, content_hi: a.content_hi || '', content_gu: a.content_gu || '',
      announcement_date: a.announcement_date, expiry_date: a.expiry_date || '',
      is_active: a.is_active,
    });
    setEditId(a.id); setTab('add');
  };

  const toggleActive = async (id) => {
    try {
      await apiClient.post(`/admin/announcements/${id}/toggle`);
      fetchList();
    } catch { toast.error('Failed to update'); }
  };

  return (
    <div>
      <div className="page-header">
        <div><h1>📢 Announcements</h1></div>
        <button className="btn btn-secondary" onClick={() => { setForm(EMPTY); setEditId(null); setTab('add'); }}>
          + New Announcement
        </button>
      </div>

      <div className="tabs">
        <button className={`tab ${tab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>All Announcements</button>
        <button className={`tab ${tab === 'add' ? 'active' : ''}`} onClick={() => { setForm(EMPTY); setEditId(null); setTab('add'); }}>
          {editId ? 'Edit' : 'Add New'}
        </button>
      </div>

      {tab === 'list' && (
        <div className="card">
          {list.length === 0 ? <p className="text-muted">No announcements yet.</p> : (
            <div className="table-container">
              <table className="table">
                <thead><tr><th>Title</th><th>Date</th><th>Expires</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {list.map(a => (
                    <tr key={a.id}>
                      <td><strong>{a.title}</strong></td>
                      <td>{a.announcement_date}</td>
                      <td>{a.expiry_date || '—'}</td>
                      <td><span className={`badge ${a.is_active ? 'badge-success' : 'badge-danger'}`}>{a.is_active ? 'Active' : 'Hidden'}</span></td>
                      <td>
                        <div className="action-btns">
                          <button className="btn btn-primary btn-sm" onClick={() => startEdit(a)}>Edit</button>
                          <button className={`btn btn-sm ${a.is_active ? 'btn-danger' : 'btn-success'}`} onClick={() => toggleActive(a.id)}>
                            {a.is_active ? 'Hide' : 'Show'}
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
          <div className="card-header">{editId ? 'Edit Announcement' : 'New Announcement'}</div>
          <form onSubmit={handleSave}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Title (English) *</label>
                <input className="form-control" value={form.title} onChange={e => setForm({...form, title: e.target.value})} required />
              </div>
              <div className="form-group">
                <label className="form-label">Title (Hindi)</label>
                <input className="form-control" value={form.title_hi} onChange={e => setForm({...form, title_hi: e.target.value})} placeholder="शीर्षक" />
              </div>
              <div className="form-group">
                <label className="form-label">Title (Gujarati)</label>
                <input className="form-control" value={form.title_gu} onChange={e => setForm({...form, title_gu: e.target.value})} placeholder="શીર્ષક" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Content (English) *</label>
              <textarea className="form-control" rows={3} value={form.content} onChange={e => setForm({...form, content: e.target.value})} required />
            </div>
            <div className="form-group">
              <label className="form-label">Content (Hindi)</label>
              <textarea className="form-control" rows={2} value={form.content_hi} onChange={e => setForm({...form, content_hi: e.target.value})} placeholder="सामग्री..." />
            </div>
            <div className="form-group">
              <label className="form-label">Content (Gujarati)</label>
              <textarea className="form-control" rows={2} value={form.content_gu} onChange={e => setForm({...form, content_gu: e.target.value})} placeholder="સામગ્રી..." />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Announcement Date *</label>
                <input type="date" className="form-control" value={form.announcement_date} onChange={e => setForm({...form, announcement_date: e.target.value})} required />
              </div>
              <div className="form-group">
                <label className="form-label">Expiry Date (optional)</label>
                <input type="date" className="form-control" value={form.expiry_date} onChange={e => setForm({...form, expiry_date: e.target.value})} />
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-outline" onClick={() => { setTab('list'); setEditId(null); setForm(EMPTY); }}>Cancel</button>
              <button type="submit" className="btn btn-secondary" disabled={loading}>{loading ? 'Saving...' : editId ? 'Update' : 'Add Announcement'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Announcements;
