import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { membersAPI } from '../../services/api';
import { toast } from 'react-toastify';
import './Members.css';

const EMPTY_FORM = {
  full_name: '', mobile: '', whatsapp_number: '',
  address: '', city: '', state: 'Gujarat', pincode: '',
  aadhar_number: '', joining_date: new Date().toISOString().split('T')[0],
};

const MemberForm = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm]     = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(isEdit);

  useEffect(() => {
    if (isEdit) {
      membersAPI.getById(id)
        .then((res) => {
          const m = res.data.member;
          setForm({
            full_name: m.full_name || '',
            mobile: m.mobile || '',
            whatsapp_number: m.whatsapp_number || '',
            address: m.address || '',
            city: m.city || '',
            state: m.state || 'Gujarat',
            pincode: m.pincode || '',
            aadhar_number: m.aadhar_number || '',
            joining_date: m.joining_date || new Date().toISOString().split('T')[0],
          });
        })
        .catch(() => toast.error('Failed to load member'))
        .finally(() => setFetching(false));
    }
  }, [id, isEdit]);

  const validate = () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = 'Name is required';
    if (!form.mobile.trim()) e.mobile = 'Mobile is required';
    else if (!/^[6-9]\d{9}$/.test(form.mobile)) e.mobile = 'Enter valid 10-digit mobile';
    if (form.whatsapp_number && !/^[6-9]\d{9}$/.test(form.whatsapp_number))
      e.whatsapp_number = 'Enter valid WhatsApp number';
    if (!form.joining_date) e.joining_date = 'Joining date is required';
    return e;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (errors[name]) setErrors((er) => ({ ...er, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    try {
      if (isEdit) {
        await membersAPI.update(id, form);
        toast.success('Member updated successfully');
      } else {
        await membersAPI.create(form);
        toast.success('Member added successfully');
      }
      navigate('/admin/members');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save member');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) return <div className="spinner" />;

  return (
    <div className="member-form-page">
      <div className="page-header">
        <h1>{isEdit ? '✏️ Edit Member' : '➕ Add New Member'}</h1>
      </div>

      <div className="card form-card">
        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            {/* Full Name */}
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input name="full_name" className={`form-control ${errors.full_name ? 'error' : ''}`}
                value={form.full_name} onChange={handleChange} placeholder="Member's full name" />
              {errors.full_name && <p className="form-error">{errors.full_name}</p>}
            </div>

            {/* Mobile */}
            <div className="form-group">
              <label className="form-label">Mobile Number *</label>
              <input name="mobile" className={`form-control ${errors.mobile ? 'error' : ''}`}
                value={form.mobile} onChange={handleChange} placeholder="10-digit mobile" maxLength={10} />
              {errors.mobile && <p className="form-error">{errors.mobile}</p>}
            </div>

            {/* WhatsApp */}
            <div className="form-group">
              <label className="form-label">WhatsApp Number</label>
              <input name="whatsapp_number" className={`form-control ${errors.whatsapp_number ? 'error' : ''}`}
                value={form.whatsapp_number} onChange={handleChange} placeholder="Same as mobile if same" maxLength={10} />
              {errors.whatsapp_number && <p className="form-error">{errors.whatsapp_number}</p>}
            </div>

            {/* Joining Date */}
            <div className="form-group">
              <label className="form-label">Joining Date *</label>
              <input type="date" name="joining_date" className={`form-control ${errors.joining_date ? 'error' : ''}`}
                value={form.joining_date} onChange={handleChange} />
              {errors.joining_date && <p className="form-error">{errors.joining_date}</p>}
            </div>

            {/* Address */}
            <div className="form-group form-group--full">
              <label className="form-label">Address</label>
              <textarea name="address" className="form-control" value={form.address}
                onChange={handleChange} rows={2} placeholder="Full address" />
            </div>

            {/* City */}
            <div className="form-group">
              <label className="form-label">City</label>
              <input name="city" className="form-control" value={form.city}
                onChange={handleChange} placeholder="City" />
            </div>

            {/* State */}
            <div className="form-group">
              <label className="form-label">State</label>
              <input name="state" className="form-control" value={form.state}
                onChange={handleChange} placeholder="State" />
            </div>

            {/* Pincode */}
            <div className="form-group">
              <label className="form-label">Pincode</label>
              <input name="pincode" className="form-control" value={form.pincode}
                onChange={handleChange} placeholder="6-digit pincode" maxLength={6} />
            </div>

            {/* Aadhar */}
            <div className="form-group">
              <label className="form-label">Aadhar Number</label>
              <input name="aadhar_number" className="form-control" value={form.aadhar_number}
                onChange={handleChange} placeholder="12-digit Aadhar" maxLength={12} />
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={() => navigate('/admin/members')}>
              Cancel
            </button>
            <button type="submit" className="btn btn-secondary" disabled={loading}>
              {loading ? 'Saving...' : isEdit ? 'Update Member' : 'Add Member'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MemberForm;
