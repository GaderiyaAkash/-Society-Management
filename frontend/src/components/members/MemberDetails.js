import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { membersAPI, reportsAPI, formatCurrency, getMonthName, getPaymentStatusBadge } from '../../services/api';
import { toast } from 'react-toastify';
import './Members.css';

const MemberDetails = () => {
  const { id } = useParams();
  const [data, setData]       = useState(null);
  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab]         = useState('collections');

  useEffect(() => {
    Promise.all([membersAPI.getById(id), reportsAPI.getMemberStatement(id)])
      .then(([mRes, sRes]) => {
        setData(mRes.data);
        setStatement(sRes.data);
      })
      .catch(() => toast.error('Failed to load member details'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="spinner" />;
  if (!data) return <div className="empty-state"><p>Member not found</p></div>;

  const { member, financial } = data;
  const loan = financial?.loan_balance || {};

  return (
    <div className="member-details-page">
      <div className="page-header">
        <div>
          <h1>👤 {member.full_name}</h1>
          <p className="page-subtitle">
            {member.member_id} &nbsp;|&nbsp;
            <span className={`badge ${member.is_active ? 'badge-success' : 'badge-danger'}`}>
              {member.is_active ? 'Active' : 'Inactive'}
            </span>
          </p>
        </div>
        <Link to={`/admin/members/edit/${id}`} className="btn btn-primary">Edit Member</Link>
      </div>

      {/* Info + Financial Cards */}
      <div className="detail-row">
        <div className="card">
          <div className="card-header">📋 Member Information</div>
          <div className="info-list">
            <InfoRow label="Member ID" value={member.member_id} />
            <InfoRow label="Mobile"    value={member.mobile} />
            <InfoRow label="WhatsApp"  value={member.whatsapp_number || '-'} />
            <InfoRow label="Address"   value={[member.address, member.city, member.state, member.pincode].filter(Boolean).join(', ') || '-'} />
            <InfoRow label="Joining Date" value={member.joining_date || '-'} />
          </div>
        </div>

        <div className="card">
          <div className="card-header">💰 Financial Summary</div>
          <div className="info-list">
            <InfoRow label="Total Paid"      value={formatCurrency(financial?.total_paid || 0)} valueClass="text-success" />
            <InfoRow label="Total Pending"   value={formatCurrency(financial?.total_pending || 0)} valueClass="text-danger" />
            <InfoRow label="Total Fines"     value={formatCurrency(financial?.total_fines || 0)} />
            <InfoRow label="Loan Taken"      value={formatCurrency(loan.total_loan_taken || 0)} />
            <InfoRow label="Loan Repaid"     value={formatCurrency(loan.total_loan_repaid || 0)} valueClass="text-success" />
            <InfoRow label="Remaining Loan"  value={formatCurrency(loan.remaining_loan || 0)} valueClass={loan.remaining_loan > 0 ? 'text-warning' : ''} />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="card table-card">
        <div className="detail-tabs">
          {['collections', 'loans', 'fines'].map((t) => (
            <button key={t} className={`modal-tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
              {t === 'collections' ? '💰 Collections' : t === 'loans' ? '🏦 Loans' : '⚠️ Fines'}
            </button>
          ))}
        </div>

        <div style={{ padding: '1rem' }}>
          {tab === 'collections' && (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Month/Year</th>
                    <th>Monthly</th>
                    <th>Fine</th>
                    <th>Loan Submit</th>
                    <th>Total</th>
                    <th>Received</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {statement?.collection_history?.length ? statement.collection_history.map((c, i) => {
                    const b = getPaymentStatusBadge(c.payment_status);
                    return (
                      <tr key={i}>
                        <td>{getMonthName(c.month)} {c.year}</td>
                        <td>{formatCurrency(c.monthly_amount)}</td>
                        <td>{formatCurrency(c.fine_amount)}</td>
                        <td>{formatCurrency(c.loan_repayment)}</td>
                        <td className="font-bold">{formatCurrency(c.total_amount)}</td>
                        <td className="text-success">{formatCurrency(c.cash_received)}</td>
                        <td><span className={`badge ${b.class}`}>{b.text}</span></td>
                        <td>{c.payment_date || '-'}</td>
                      </tr>
                    );
                  }) : <tr><td colSpan={8} className="text-center text-muted">No records</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'loans' && (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {statement?.loan_history?.length ? statement.loan_history.map((l, i) => (
                    <tr key={i}>
                      <td>{l.transaction_date}</td>
                      <td>
                        <span className={`badge ${l.transaction_type === 'loan_given' ? 'badge-info' : 'badge-success'}`}>
                          {l.transaction_type === 'loan_given' ? 'Loan Given' : 'Repayment'}
                        </span>
                      </td>
                      <td className={l.transaction_type === 'loan_given' ? 'text-danger' : 'text-success'}>
                        {l.transaction_type === 'loan_given' ? '-' : '+'}{formatCurrency(l.amount)}
                      </td>
                      <td>{l.description || '-'}</td>
                    </tr>
                  )) : <tr><td colSpan={4} className="text-center text-muted">No loans</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'fines' && (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Month/Year</th>
                    <th>Amount</th>
                    <th>Reason</th>
                    <th>Date Applied</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {statement?.fine_history?.length ? statement.fine_history.map((f, i) => (
                    <tr key={i}>
                      <td>{getMonthName(f.fine_month)} {f.fine_year}</td>
                      <td className="text-danger">{formatCurrency(f.fine_amount)}</td>
                      <td>{f.reason}</td>
                      <td>{f.applied_date}</td>
                      <td><span className={`badge ${f.is_paid ? 'badge-success' : 'badge-warning'}`}>{f.is_paid ? 'Paid' : 'Unpaid'}</span></td>
                    </tr>
                  )) : <tr><td colSpan={5} className="text-center text-muted">No fines</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const InfoRow = ({ label, value, valueClass = '' }) => (
  <div className="info-row">
    <span className="info-label">{label}</span>
    <span className={`info-value ${valueClass}`}>{value}</span>
  </div>
);

export default MemberDetails;
