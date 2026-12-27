import React, { useState, useEffect, useCallback } from 'react';
import { collectionsAPI, formatCurrency, getMonthName, getPaymentStatusBadge } from '../../services/api';
import { toast } from 'react-toastify';
import PaymentModal from './PaymentModal';
import CreateMonthModal from './CreateMonthModal';
import './MonthlyRegister.css';

const MonthlyRegister = () => {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear]   = useState(now.getFullYear());
  const [register, setRegister] = useState([]);
  const [summary, setSummary]   = useState({});
  const [loading, setLoading]   = useState(false);
  const [paymentModal, setPaymentModal] = useState(null);   // { row }
  const [createModal, setCreateModal]   = useState(false);

  const fetchRegister = useCallback(async () => {
    setLoading(true);
    try {
      const res = await collectionsAPI.getMonthlyRegister(month, year);
      setRegister(res.data.register || []);
      setSummary(res.data.summary || {});
    } catch (err) {
      const status = err.response?.status;
      if (status !== 404) toast.error('Failed to load register');
      setRegister([]);
      setSummary({});
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => { fetchRegister(); }, [fetchRegister]);

  const months = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: getMonthName(i + 1) }));
  const years  = Array.from({ length: 10 }, (_, i) => now.getFullYear() - 2 + i);

  const statusBadge = (status) => {
    const b = getPaymentStatusBadge(status);
    return <span className={`badge ${b.class}`}>{b.text}</span>;
  };

  return (
    <div className="monthly-register">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1>💰 Monthly Collection Register</h1>
          <p className="page-subtitle">Cash collection register — CASH ONLY payments</p>
        </div>
        <button className="btn btn-secondary" onClick={() => setCreateModal(true)}>
          + Create Month
        </button>
      </div>

      {/* Month / Year Selector */}
      <div className="card period-selector">
        <div className="selector-row">
          <div className="form-group">
            <label className="form-label">Select Month</label>
            <select
              className="form-control"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {months.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Select Year</label>
            <select
              className="form-control"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div className="form-group selector-btn">
            <button className="btn btn-primary" onClick={fetchRegister} disabled={loading}>
              {loading ? 'Loading...' : 'Load Register'}
            </button>
          </div>
        </div>
      </div>

      {/* Summary Row */}
      {summary.total_members > 0 && (
        <div className="summary-row">
          <div className="summary-item">
            <span className="summary-label">Members</span>
            <span className="summary-value">{summary.total_members}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Expected</span>
            <span className="summary-value">{formatCurrency(summary.total_expected || 0)}</span>
          </div>
          <div className="summary-item text-success">
            <span className="summary-label">Collected</span>
            <span className="summary-value">{formatCurrency(summary.total_collected || 0)}</span>
          </div>
          <div className="summary-item text-danger">
            <span className="summary-label">Pending</span>
            <span className="summary-value">{formatCurrency(summary.total_pending || 0)}</span>
          </div>
          <div className="summary-item text-success">
            <span className="summary-label">Paid</span>
            <span className="summary-value">{summary.paid_count}</span>
          </div>
          <div className="summary-item text-danger">
            <span className="summary-label">Unpaid</span>
            <span className="summary-value">{summary.pending_count}</span>
          </div>
        </div>
      )}

      {/* Register Table */}
      <div className="card table-card">
        {loading ? (
          <div className="spinner" />
        ) : register.length === 0 ? (
          <div className="empty-state">
            <p>No collection records for {getMonthName(month)} {year}</p>
            <button className="btn btn-primary mt-2" onClick={() => setCreateModal(true)}>
              Create Collections for This Month
            </button>
          </div>
        ) : (
          <div className="table-container">
            <table className="table register-table">
              <thead>
                <tr>
                  <th>Sr.</th>
                  <th>Member ID</th>
                  <th>Member Name</th>
                  <th>Monthly Amt</th>
                  <th>Fine</th>
                  <th>Loan Given</th>
                  <th>Loan Submit</th>
                  <th>Remaining Loan</th>
                  <th>Total Amount</th>
                  <th>Cash Received</th>
                  <th>Status</th>
                  <th>Payment Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {register.map((row) => (
                  <tr key={row.collection_id} className={`row-${row.payment_status}`}>
                    <td>{row.sr_no}</td>
                    <td className="member-code">{row.member_code}</td>
                    <td className="member-name">{row.member_name}</td>
                    <td className="amount">{formatCurrency(row.monthly_amount)}</td>
                    <td className={`amount ${row.fine_amount > 0 ? 'text-danger' : ''}`}>
                      {formatCurrency(row.fine_amount)}
                    </td>
                    <td className="amount text-info">-</td>
                    <td className="amount">
                      {formatCurrency(row.loan_repayment)}
                    </td>
                    <td className={`amount ${row.remaining_loan > 0 ? 'text-warning' : ''}`}>
                      {formatCurrency(row.remaining_loan)}
                    </td>
                    <td className="amount font-bold">
                      {formatCurrency(row.total_amount)}
                    </td>
                    <td className={`amount ${row.cash_received > 0 ? 'text-success' : ''}`}>
                      {formatCurrency(row.cash_received)}
                    </td>
                    <td>{statusBadge(row.payment_status)}</td>
                    <td>{row.payment_date || '-'}</td>
                    <td>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => setPaymentModal({ row })}
                      >
                        Update
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="totals-row">
                  <td colSpan={3}><strong>TOTAL</strong></td>
                  <td><strong>{formatCurrency(register.reduce((s, r) => s + r.monthly_amount, 0))}</strong></td>
                  <td><strong>{formatCurrency(register.reduce((s, r) => s + r.fine_amount, 0))}</strong></td>
                  <td>-</td>
                  <td><strong>{formatCurrency(register.reduce((s, r) => s + r.loan_repayment, 0))}</strong></td>
                  <td>-</td>
                  <td><strong>{formatCurrency(register.reduce((s, r) => s + r.total_amount, 0))}</strong></td>
                  <td><strong>{formatCurrency(register.reduce((s, r) => s + r.cash_received, 0))}</strong></td>
                  <td colSpan={3}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      {paymentModal && (
        <PaymentModal
          row={paymentModal.row}
          month={month}
          year={year}
          onClose={() => setPaymentModal(null)}
          onSuccess={() => { setPaymentModal(null); fetchRegister(); }}
        />
      )}

      {createModal && (
        <CreateMonthModal
          currentMonth={month}
          currentYear={year}
          onClose={() => setCreateModal(false)}
          onSuccess={() => { setCreateModal(false); fetchRegister(); }}
        />
      )}
    </div>
  );
};

export default MonthlyRegister;
