import React, { useState } from 'react';
import { collectionsAPI, getMonthName } from '../../services/api';
import { toast } from 'react-toastify';
import './Modal.css';

const CreateMonthModal = ({ currentMonth, currentYear, onClose, onSuccess }) => {
  const [month, setMonth] = useState(currentMonth);
  const [year, setYear]   = useState(currentYear);
  const [loading, setLoading] = useState(false);

  const months = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: getMonthName(i + 1) }));
  const now = new Date();
  const years = Array.from({ length: 8 }, (_, i) => now.getFullYear() - 2 + i);

  const handleCreate = async () => {
    setLoading(true);
    try {
      const res = await collectionsAPI.createMonth({ month, year });
      toast.success(res.data.message);
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create collections');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal confirm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Create Monthly Collections</h3>
            <p>Auto-generate ₹1,000 dues for all active members</p>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="alert alert-info">
            This will create collection records (₹1,000 each) for all <strong>active members</strong>.
            Existing records for the same month will be <strong>skipped</strong>.
          </div>
          <div className="form-group">
            <label className="form-label">Month</label>
            <select className="form-control" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Year</label>
            <select className="form-control" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div className="confirm-actions">
            <button className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary" onClick={handleCreate} disabled={loading}>
              {loading ? 'Creating...' : `Create for ${getMonthName(month)} ${year}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateMonthModal;
