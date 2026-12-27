import React, { useState, useEffect } from 'react';
import { reportsAPI, membersAPI, formatCurrency, formatDate, getMonthName, getPaymentStatusBadge } from '../../services/api';
import { toast } from 'react-toastify';
import '../loans/Loans.css';
import './Reports.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const Reports = () => {
  const now = new Date();
  const [tab, setTab] = useState('monthly');
  const [members, setMembers] = useState([]);

  // Monthly
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [monthlyData, setMonthlyData] = useState(null);

  // Yearly
  const [reportYear, setReportYear] = useState(now.getFullYear());
  const [yearlyData, setYearlyData] = useState(null);

  // Member statement
  const [stmtMember, setStmtMember] = useState('');
  const [stmtData, setStmtData] = useState(null);

  // Pending
  const [pendingData, setPendingData] = useState(null);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    membersAPI.getAll().then((res) => setMembers(res.data.members || [])).catch(() => {});
    fetchPending();
  }, []);

  const fetchMonthly = async () => {
    setLoading(true);
    try {
      const res = await reportsAPI.getMonthlyReport(month, year);
      setMonthlyData(res.data);
    } catch {
      toast.error('Failed to load monthly report');
    } finally {
      setLoading(false);
    }
  };

  const fetchYearly = async () => {
    setLoading(true);
    try {
      const res = await reportsAPI.getYearlyReport(reportYear);
      setYearlyData(res.data);
    } catch {
      toast.error('Failed to load yearly report');
    } finally {
      setLoading(false);
    }
  };

  const fetchPending = async () => {
    try {
      const res = await reportsAPI.getPendingPayments();
      setPendingData(res.data);
    } catch {
      toast.error('Failed to load pending payments');
    }
  };

  const fetchStatement = async (memberId) => {
    if (!memberId) {
      setStmtData(null);
      return;
    }
    setLoading(true);
    try {
      const res = await reportsAPI.getMemberStatement(memberId);
      setStmtData(res.data);
    } catch {
      toast.error('Failed to load member statement');
    } finally {
      setLoading(false);
    }
  };

  const months = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: getMonthName(i + 1) }));
  const years = Array.from({ length: 10 }, (_, i) => now.getFullYear() - 5 + i);

  const statusBadge = (status) => {
    const b = getPaymentStatusBadge(status);
    return <span className={`badge ${b.class}`}>{b.text}</span>;
  };

  const SummaryRow = ({ label, value, danger }) => (
    <div className="month-stat">
      <span className="month-stat-label">{label}</span>
      <span className={`month-stat-value ${danger ? 'text-danger' : ''}`}>{value}</span>
    </div>
  );

  return (
    <div className="reports-page">
      <div className="page-header">
        <div>
          <h1>📈 Reports</h1>
          <p className="page-subtitle">Financial reports and statements</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab ${tab === 'monthly' ? 'active' : ''}`} onClick={() => setTab('monthly')}>
          Monthly Report
        </button>
        <button className={`tab ${tab === 'yearly' ? 'active' : ''}`} onClick={() => setTab('yearly')}>
          Yearly Report
        </button>
        <button className={`tab ${tab === 'pending' ? 'active' : ''}`} onClick={() => setTab('pending')}>
          Pending Payments ({pendingData?.count || 0})
        </button>
        <button className={`tab ${tab === 'member' ? 'active' : ''}`} onClick={() => setTab('member')}>
          Member Statement
        </button>
      </div>

      {/* MONTHLY */}
      {tab === 'monthly' && (
        <div className="card">
          <div className="selector-row">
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
            <button className="btn btn-primary" onClick={fetchMonthly} disabled={loading}>
              {loading ? 'Loading...' : 'Generate'}
            </button>
          </div>

          {monthlyData && (
            <>
              <div className="export-row">
                <a
                  href={`${API_BASE}/export/monthly-excel/${month}/${year}`}
                  className="btn btn-success btn-sm"
                  target="_blank" rel="noreferrer"
                >⬇ Excel</a>
                <a
                  href={`${API_BASE}/export/monthly-pdf/${month}/${year}`}
                  className="btn btn-danger btn-sm"
                  target="_blank" rel="noreferrer"
                >⬇ PDF</a>
              </div>
              <div className="month-stats">
                <SummaryRow label="Members" value={monthlyData.summary?.total_members || 0} />
                <SummaryRow label="Expected" value={formatCurrency(monthlyData.summary?.total_expected || 0)} />
                <SummaryRow label="Collected" value={formatCurrency(monthlyData.summary?.total_collected || 0)} />
                <SummaryRow label="Pending" value={formatCurrency(monthlyData.summary?.total_pending || 0)} danger />
                <SummaryRow label="Paid" value={monthlyData.summary?.paid_count || 0} />
                <SummaryRow label="Unpaid" value={monthlyData.summary?.pending_count || 0} danger />
              </div>

              {monthlyData.details?.length > 0 && (
                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Monthly</th>
                        <th>Fine</th>
                        <th>Loan Repay</th>
                        <th>Remaining Loan</th>
                        <th>Total</th>
                        <th>Received</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {monthlyData.details.map((d, i) => (
                        <tr key={i}>
                          <td><strong>{d.member_name}</strong><br /><small className="text-muted">{d.member_id}</small></td>
                          <td className="currency">{formatCurrency(d.monthly_amount)}</td>
                          <td className="currency">{formatCurrency(d.fine_amount)}</td>
                          <td className="currency">{formatCurrency(d.loan_repayment)}</td>
                          <td className="currency">{formatCurrency(d.remaining_loan)}</td>
                          <td className="currency">{formatCurrency(d.total_amount)}</td>
                          <td className="currency">{formatCurrency(d.cash_received)}</td>
                          <td>{statusBadge(d.payment_status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* YEARLY */}
      {tab === 'yearly' && (
        <div className="card">
          <div className="selector-row">
            <div className="form-group">
              <label className="form-label">Year</label>
              <select className="form-control" value={reportYear} onChange={(e) => setReportYear(Number(e.target.value))}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <button className="btn btn-primary" onClick={fetchYearly} disabled={loading}>
              {loading ? 'Loading...' : 'Generate'}
            </button>
          </div>

          {yearlyData && (
            <>
              <div className="month-stats">
                <SummaryRow label="Yearly Expected" value={formatCurrency(yearlyData.yearly_totals?.total_expected || 0)} />
                <SummaryRow label="Yearly Collected" value={formatCurrency(yearlyData.yearly_totals?.total_collected || 0)} />
                <SummaryRow label="Yearly Pending" value={formatCurrency(yearlyData.yearly_totals?.total_pending || 0)} danger />
              </div>

              {yearlyData.monthly_summaries?.length > 0 ? (
                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Members</th>
                        <th>Expected</th>
                        <th>Collected</th>
                        <th>Pending</th>
                        <th>Paid</th>
                        <th>Unpaid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {yearlyData.monthly_summaries.map((s, i) => (
                        <tr key={i}>
                          <td>{getMonthName(s.collection_month || s.month)} {s.collection_year || reportYear}</td>
                          <td>{s.total_members}</td>
                          <td className="currency">{formatCurrency(s.total_expected)}</td>
                          <td className="currency">{formatCurrency(s.total_collected)}</td>
                          <td className="currency text-danger">{formatCurrency(s.total_pending)}</td>
                          <td>{s.paid_count}</td>
                          <td>{s.pending_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted">No collection data for {reportYear}.</p>
              )}
            </>
          )}
        </div>
      )}

      {/* PENDING */}
      {tab === 'pending' && (
        <div className="card">
          <div className="card-header">
            Pending Payments — Total: {formatCurrency(pendingData?.total_pending || 0)}
          </div>
          {pendingData?.pending_payments?.length > 0 ? (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Mobile</th>
                    <th>Month</th>
                    <th>Total</th>
                    <th>Received</th>
                    <th>Pending</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingData.pending_payments.map((p, i) => (
                    <tr key={i}>
                      <td><strong>{p.member_name}</strong><br /><small className="text-muted">{p.member_id}</small></td>
                      <td>{p.mobile}</td>
                      <td>{getMonthName(p.month)} {p.year}</td>
                      <td className="currency">{formatCurrency(p.total_amount)}</td>
                      <td className="currency">{formatCurrency(p.cash_received)}</td>
                      <td className="currency text-danger">{formatCurrency(p.pending_amount)}</td>
                      <td>{statusBadge(p.payment_status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-muted">No pending payments. 🎉</p>
          )}
        </div>
      )}

      {/* MEMBER STATEMENT */}
      {tab === 'member' && (
        <div className="card">
          <div className="card-header">Member Financial Statement</div>
          <div className="form-group">
            <label className="form-label">Select Member</label>
            <select
              className="form-control"
              value={stmtMember}
              onChange={(e) => {
                setStmtMember(e.target.value);
                fetchStatement(e.target.value);
              }}
            >
              <option value="">Select member...</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.member_id} — {m.full_name}</option>
              ))}
            </select>
          </div>

          {loading && <div className="spinner" />}

          {stmtData && !loading && (
            <>
              <div className="month-stats">
                <SummaryRow label="Total Paid" value={formatCurrency(stmtData.financial_summary?.total_paid || 0)} />
                <SummaryRow label="Total Pending" value={formatCurrency(stmtData.financial_summary?.total_pending || 0)} danger />
                <SummaryRow
                  label="Loan Balance"
                  value={formatCurrency(stmtData.financial_summary?.loan_balance?.remaining_loan || 0)}
                  danger={(stmtData.financial_summary?.loan_balance?.remaining_loan || 0) > 0}
                />
              </div>

              <h4>Collection History</h4>
              {stmtData.collection_history?.length > 0 ? (
                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Monthly</th>
                        <th>Fine</th>
                        <th>Loan Repay</th>
                        <th>Total</th>
                        <th>Received</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stmtData.collection_history.map((c, i) => (
                        <tr key={i}>
                          <td>{getMonthName(c.month)} {c.year}</td>
                          <td className="currency">{formatCurrency(c.monthly_amount)}</td>
                          <td className="currency">{formatCurrency(c.fine_amount)}</td>
                          <td className="currency">{formatCurrency(c.loan_repayment)}</td>
                          <td className="currency">{formatCurrency(c.total_amount)}</td>
                          <td className="currency">{formatCurrency(c.cash_received)}</td>
                          <td>{statusBadge(c.payment_status)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted">No collection records.</p>
              )}

              <h4 className="mt-3">Loan History</h4>
              {stmtData.loan_history?.length > 0 ? (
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
                      {stmtData.loan_history.map((l, i) => (
                        <tr key={i}>
                          <td>{formatDate(l.transaction_date)}</td>
                          <td>{l.transaction_type === 'loan_given' ? 'Loan Given' : 'Repayment'}</td>
                          <td className="currency">{formatCurrency(l.amount)}</td>
                          <td>{l.description || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted">No loan transactions.</p>
              )}

              <h4 className="mt-3">Fine History</h4>
              {stmtData.fine_history?.length > 0 ? (
                <div className="table-container">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>For Month</th>
                        <th>Amount</th>
                        <th>Reason</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stmtData.fine_history.map((f, i) => (
                        <tr key={i}>
                          <td>{getMonthName(f.fine_month)} {f.fine_year}</td>
                          <td className="currency">{formatCurrency(f.fine_amount)}</td>
                          <td>{f.reason}</td>
                          <td><span className={`badge ${f.is_paid ? 'badge-success' : 'badge-danger'}`}>{f.is_paid ? 'Paid' : 'Unpaid'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-muted">No fines.</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default Reports;
