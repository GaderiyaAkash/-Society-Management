import React, { useState, useEffect } from 'react';
import { authAPI } from '../../services/api';
import apiClient from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import './Settings.css';

const Settings = () => {
  const { user } = useAuth();

  // ── Password change ──
  const [passwords, setPasswords] = useState({
    old_password: '', new_password: '', confirm_password: '',
  });
  const [pwLoading, setPwLoading] = useState(false);

  // ── Society settings ──
  const [society, setSociety] = useState(null);
  const [socLoading, setSocLoading] = useState(true);
  const [socSaving, setSocSaving] = useState(false);

  // ── WhatsApp test ──
  const [testNumber, setTestNumber]   = useState('');
  const [testLoading, setTestLoading] = useState(false);

  useEffect(() => {
    apiClient.get('/settings/')
      .then((r) => setSociety(r.data))
      .catch(() => toast.error('Failed to load settings'))
      .finally(() => setSocLoading(false));
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!passwords.old_password || !passwords.new_password) {
      toast.error('All fields are required');
      return;
    }
    if (passwords.new_password.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    if (passwords.new_password !== passwords.confirm_password) {
      toast.error('New passwords do not match');
      return;
    }
    setPwLoading(true);
    try {
      await authAPI.changePassword({ old_password: passwords.old_password, new_password: passwords.new_password });
      toast.success('Password changed successfully');
      setPasswords({ old_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to change password');
    } finally {
      setPwLoading(false);
    }
  };

  const handleSocietySave = async (e) => {
    e.preventDefault();
    setSocSaving(true);
    try {
      await apiClient.put('/settings/', society);
      toast.success('Society settings saved');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save settings');
    } finally {
      setSocSaving(false);
    }
  };

  const handleTestWhatsApp = async (e) => {
    e.preventDefault();
    if (!testNumber) { toast.error('Enter a test number'); return; }
    setTestLoading(true);
    try {
      const res = await apiClient.post('/settings/test-whatsapp', { test_number: testNumber });
      if (res.data.success) toast.success('Test message sent! Check your WhatsApp.');
      else toast.error(res.data.error || 'Failed');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Test failed');
    } finally {
      setTestLoading(false);
    }
  };

  return (
    <div className="settings-page">
      <div className="page-header">
        <h1>⚙️ Settings</h1>
      </div>

      <div className="settings-grid">
        {/* Admin Profile */}
        <div className="card">
          <div className="card-header">👤 Admin Profile</div>
          <div className="profile-info">
            <ProfileRow label="Username"  value={user?.username} />
            <ProfileRow label="Full Name" value={user?.full_name} />
            <ProfileRow label="Role"      value={user?.role} />
            <ProfileRow label="Email"     value={user?.email || '-'} />
          </div>
        </div>

        {/* Change Password */}
        <div className="card">
          <div className="card-header">🔐 Change Password</div>
          <form onSubmit={handlePasswordChange}>
            <div className="form-group">
              <label className="form-label">Current Password</label>
              <input type="password" className="form-control"
                value={passwords.old_password}
                onChange={(e) => setPasswords({ ...passwords, old_password: e.target.value })}
                placeholder="Enter current password" />
            </div>
            <div className="form-group">
              <label className="form-label">New Password</label>
              <input type="password" className="form-control"
                value={passwords.new_password}
                onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
                placeholder="Minimum 6 characters" />
            </div>
            <div className="form-group">
              <label className="form-label">Confirm New Password</label>
              <input type="password" className="form-control"
                value={passwords.confirm_password}
                onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })}
                placeholder="Re-enter new password" />
            </div>
            <button type="submit" className="btn btn-primary" disabled={pwLoading}>
              {pwLoading ? 'Saving...' : 'Change Password'}
            </button>
          </form>
        </div>

        {/* Society Settings */}
        <div className="card settings-wide">
          <div className="card-header">🏛️ Society Settings</div>
          {socLoading ? <div className="spinner" /> : society && (
            <form onSubmit={handleSocietySave}>
              <div className="settings-form-grid">
                <div className="form-group">
                  <label className="form-label">Society Name (English)</label>
                  <input className="form-control" value={society.society_name || ''}
                    onChange={(e) => setSociety({ ...society, society_name: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Society Name (Hindi)</label>
                  <input className="form-control" value={society.society_name_hi || ''}
                    onChange={(e) => setSociety({ ...society, society_name_hi: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Society Name (Gujarati)</label>
                  <input className="form-control" value={society.society_name_gu || ''}
                    onChange={(e) => setSociety({ ...society, society_name_gu: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Monthly Amount (₹)</label>
                  <input type="number" className="form-control" value={society.monthly_amount || 1000}
                    onChange={(e) => setSociety({ ...society, monthly_amount: parseFloat(e.target.value) })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Number</label>
                  <input className="form-control" value={society.contact_number || ''}
                    onChange={(e) => setSociety({ ...society, contact_number: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input type="email" className="form-control" value={society.email || ''}
                    onChange={(e) => setSociety({ ...society, email: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Default Language</label>
                  <select className="form-control" value={society.language_default || 'hi'}
                    onChange={(e) => setSociety({ ...society, language_default: e.target.value })}>
                    <option value="hi">हिंदी (Hindi)</option>
                    <option value="gu">ગુજરાતી (Gujarati)</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div className="form-group form-group--full">
                  <label className="form-label">Address</label>
                  <textarea className="form-control" rows={2} value={society.address || ''}
                    onChange={(e) => setSociety({ ...society, address: e.target.value })} />
                </div>
              </div>
              <button type="submit" className="btn btn-secondary" disabled={socSaving}>
                {socSaving ? 'Saving...' : 'Save Society Settings'}
              </button>
            </form>
          )}
        </div>

        {/* WhatsApp Configuration */}
        <div className="card settings-wide">
          <div className="card-header">📱 WhatsApp Configuration</div>
          {society?.whatsapp_configuration_allowed ? (
            <>
              <div className="alert alert-info">
                Get credentials from <strong>developers.facebook.com</strong> → Your App → WhatsApp → API Setup
              </div>
              <form onSubmit={async (e) => { e.preventDefault(); handleSocietySave(e); }}>
                <div className="settings-form-grid">
                  <div className="form-group">
                    <label className="form-label">Access Token</label>
                    <input type="password" className="form-control"
                      placeholder={society.whatsapp_configured ? '(saved — paste new to update)' : 'Enter access token'}
                      onChange={(e) => setSociety({ ...society, whatsapp_access_token: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Phone Number ID</label>
                    <input className="form-control"
                      placeholder={society.whatsapp_configured ? '(saved)' : 'Enter phone number ID'}
                      onChange={(e) => setSociety({ ...society, whatsapp_phone_number_id: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Business Account ID</label>
                    <input className="form-control"
                      placeholder={society.whatsapp_configured ? '(saved)' : 'Enter business ID'}
                      onChange={(e) => setSociety({ ...society, whatsapp_business_id: e.target.value })} />
                  </div>
                </div>
                <div className="d-flex gap-2">
                  <button type="submit" className="btn btn-primary" disabled={socSaving}>
                    {socSaving ? 'Saving...' : 'Save WhatsApp Credentials'}
                  </button>
                  <span className={`badge mt-1 ${society.whatsapp_configured ? 'badge-success' : 'badge-warning'}`}>
                    {society.whatsapp_configured ? '✅ Configured' : '⚠️ Not configured'}
                  </span>
                </div>
              </form>
              <hr style={{ margin: '1.5rem 0' }} />
              <h4>Test WhatsApp</h4>
              <form onSubmit={handleTestWhatsApp} className="d-flex gap-2">
                <input className="form-control"
                  value={testNumber}
                  onChange={(e) => setTestNumber(e.target.value)}
                  placeholder="10-digit mobile (e.g. 9876543210)"
                  style={{ maxWidth: '280px' }} />
                <button type="submit" className="btn btn-outline" disabled={testLoading}>
                  {testLoading ? 'Sending...' : 'Send Test Message'}
                </button>
              </form>
            </>
          ) : society ? (
            <div className="alert alert-info">
              WhatsApp is disabled on the public free demo. Credentials and test messages are only available in a private production deployment.
            </div>
          ) : null}
        </div>

        {/* System Info */}
        <div className="card">
          <div className="card-header">ℹ️ System Info</div>
          <div className="profile-info">
            <ProfileRow label="Version"       value="1.0.0" />
            <ProfileRow label="Scheduler"     value="Every 9th of month, 9 AM IST" />
            <ProfileRow label="Due Date"      value="10th of every month" />
            <ProfileRow label="Currency"      value="Indian Rupees (₹)" />
            <ProfileRow label="Timezone"      value="Asia/Kolkata (IST)" />
            <ProfileRow label="Payment Mode"  value="CASH ONLY" />
          </div>
        </div>
      </div>
    </div>
  );
};

const ProfileRow = ({ label, value }) => (
  <div className="profile-row">
    <span className="profile-label">{label}</span>
    <span className="profile-value">{value}</span>
  </div>
);

export default Settings;
