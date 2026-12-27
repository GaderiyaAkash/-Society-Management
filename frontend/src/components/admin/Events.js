import React, { useState, useEffect } from 'react';
import apiClient from '../../services/api';
import { toast } from 'react-toastify';
import '../loans/Loans.css';

const EMPTY = {
  event_name: '', event_name_hi: '', event_name_gu: '',
  description: '', description_hi: '', description_gu: '',
  event_date: new Date().toISOString().split('T')[0],
  event_time: '', venue: '', is_active: true,
};

const Events = () => {
  const [list, setList]       = useState([]);
  const [form, setForm]       = useState(EMPTY);
  const [editId, setEditId]   = useState(null);
  const [tab, setTab]         = useState('list');
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetchList(); }, []);

  const fetchList = async () => {
    try {
      const r = await apiClient.get('/admin/events');
      setList(r.data.events || []);
    } catch { toast.error('Failed to load events'); }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.event_name || !form.event_date) {
      toast.error('Event name and date are required'); return;
    }
    setLoading(true);
    try {
      if (editId) {
        await apiClient.put(`/admin/events/${editId}`, form);
        toast.success('Event updated');
      } else {
        await apiClient.post('/admin/events', form);
        toast.success('Event added');
      }
      setForm(EMPTY); setEditId(null); setTab('list'); fetchList();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Save failed');
    } finally { setLoading(false); }
  };

  const startEdit = (ev) => {
    setForm({ ...ev }); setEditId(ev.id); setTab('add');
  };

  const toggleActive = async (id) => {
    try { await apiClient.post(`/admin/events/${id}/toggle`); fetchList(); }
    catch { toast.error('Failed to update'); }
  };

  return (
    <div>
      <div className="page-header">
        <div><h1>📅 Events</h1></div>
        <button className="btn btn-secondary" onClick={() => { setForm(EMPTY); setEditId(null); setTab('add'); }}>
          + New Event
        </button>
      </div>

      <div className="tabs">
        <button className={`tab ${tab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>All Events</button>
        <button className={`tab ${tab === 'add' ? 'active' : ''}`} onClick={() => { setForm(EMPTY); setEditId(null); setTab('add'); }}>
          {editId ? 'Edit' : 'Add New'}
        </button>
      </div>

      {tab === 'list' && (
        <div className="card">
          {list.length === 0 ? <p className="text-muted">No events yet.</p> : (
            <div className="table-container">
              <table className="table">
                <thead><tr><th>Event</th><th>Date</th><th>Time</th><th>Venue</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {list.map(ev => (
                    <tr key={ev.id}>
                      <td><strong>{ev.event_name}</strong></td>
                      <td>{ev.event_date}</td>
                      <td>{ev.event_time || '—'}</td>
                      <td>{ev.venue || '—'}</td>
                      <td><span className={`badge ${ev.is_active ? 'badge-success' : 'badge-danger'}`}>{ev.is_active ? 'Active' : 'Hidden'}</span></td>
                      <td>
                        <div className="action-btns">
                          <button className="btn btn-primary btn-sm" onClick={() => startEdit(ev)}>Edit</button>
                          <button className={`btn btn-sm ${ev.is_active ? 'btn-danger' : 'btn-success'}`} onClick={() => toggleActive(ev.id)}>
                            {ev.is_active ? 'Hide' : 'Show'}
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
          <div className="card-header">{editId ? 'Edit Event' : 'New Event'}</div>
          <form onSubmit={handleSave}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Event Name (English) *</label>
                <input className="form-control" value={form.event_name} onChange={e => setForm({...form, event_name: e.target.value})} required />
              </div>
              <div className="form-group">
                <label className="form-label">Event Name (Hindi)</label>
                <input className="form-control" value={form.event_name_hi} onChange={e => setForm({...form, event_name_hi: e.target.value})} placeholder="कार्यक्रम का नाम" />
              </div>
              <div className="form-group">
                <label className="form-label">Event Name (Gujarati)</label>
                <input className="form-control" value={form.event_name_gu} onChange={e => setForm({...form, event_name_gu: e.target.value})} placeholder="કાર્યક્રમ નું નામ" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Date *</label>
                <input type="date" className="form-control" value={form.event_date} onChange={e => setForm({...form, event_date: e.target.value})} required />
              </div>
              <div className="form-group">
                <label className="form-label">Time</label>
                <input type="time" className="form-control" value={form.event_time} onChange={e => setForm({...form, event_time: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Venue</label>
                <input className="form-control" value={form.venue} onChange={e => setForm({...form, venue: e.target.value})} placeholder="Location / Address" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Description (English)</label>
              <textarea className="form-control" rows={2} value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Description (Hindi)</label>
                <textarea className="form-control" rows={2} value={form.description_hi} onChange={e => setForm({...form, description_hi: e.target.value})} placeholder="विवरण..." />
              </div>
              <div className="form-group">
                <label className="form-label">Description (Gujarati)</label>
                <textarea className="form-control" rows={2} value={form.description_gu} onChange={e => setForm({...form, description_gu: e.target.value})} placeholder="વિગત..." />
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-outline" onClick={() => { setTab('list'); setEditId(null); setForm(EMPTY); }}>Cancel</button>
              <button type="submit" className="btn btn-secondary" disabled={loading}>{loading ? 'Saving...' : editId ? 'Update' : 'Add Event'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Events;
