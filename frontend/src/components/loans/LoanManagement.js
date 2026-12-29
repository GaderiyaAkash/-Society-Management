import React, { useState, useEffect } from 'react';
import { loansAPI, membersAPI, formatCurrency, formatDate } from '../../services/api';
import { toast } from 'react-toastify';
import './Loans.css';

const LoanManagement = ({ standalone = false }) => {
  const now = new Date();
  const [tab, setTab] = useState(standalone ? 'repay' : 'give');
  const [members, setMembers] = useState([]);

  // Give loan form
  const [form, setForm] = useState({
    member_id: '',
    amount: '',
    transaction_date: now.toISOString().slice(0, 10),
    description: '',
    lender_member_ids: [],
  });
  const [submitting, setSubmitting] = useState(false);
  const [repaymentForm, setRepaymentForm] = useState({
    member_id: '',
    amount: '',
    transaction_date: now.toISOString().slice(0, 10),
    description: '',
  });
  const [repaymentSubmitting, setRepaymentSubmitting] = useState(false);

  // Outstanding loans
  const [outstanding, setOutstanding] = useState([]);
  const [totalOutstanding, setTotalOutstanding] = useState(0);

  // Member loan history
  const [selectedMember, setSelectedMember] = useState('');
  const [memberLoans, setMemberLoans] = useState([]);
  const [loanBalance, setLoanBalance] = useState(null);

  useEffect(() => {
    if (!standalone) fetchMembers();
    fetchOutstanding();
    setTab(standalone ? 'repay' : 'give');
  }, [standalone]);

  const fetchMembers = async () => {
    try {
      const res = await membersAPI.getAll({ is_active: 'true' });
      setMembers(res.data.members || []);
    } catch {
      toast.error('Failed to load members');
    }
  };

  const fetchOutstanding = async () => {
    try {
      const res = await loansAPI.getOutstandingLoans();
      setOutstanding(res.data.outstanding_loans || []);
      setTotalOutstanding(res.data.total_outstanding || 0);
    } catch {
      // silent — shown on tab
    }
  };

  const fetchMemberLoans = async (memberId) => {
    if (!memberId) {
      setMemberLoans([]);
      setLoanBalance(null);
      return;
    }
    try {
      const res = await loansAPI.getMemberLoans(memberId);
      setMemberLoans(res.data.loans || []);
      setLoanBalance(res.data.balance);
    } catch {
      toast.error('Failed to load loan history');
    }
  };

  const handleGiveLoan = async (e) => {
    e.preventDefault();
    if (!form.member_id || !form.amount || parseFloat(form.amount) <= 0) {
      toast.error('Please select a member and enter a valid amount');
      return;
    }
    setSubmitting(true);
    try {
      await loansAPI.giveLoan({
        member_id: Number(form.member_id),
        amount: parseFloat(form.amount),
        transaction_date: form.transaction_date,
        description: form.description,
        lender_member_ids: form.lender_member_ids,
      });
      toast.success('Loan recorded successfully');
      setForm({
        member_id: '',
        amount: '',
        transaction_date: now.toISOString().slice(0, 10),
        description: '',
        lender_member_ids: [],
      });
      fetchOutstanding();
      if (selectedMember === form.member_id) fetchMemberLoans(selectedMember);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record loan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRepayLoan = async (e) => {
    e.preventDefault();
    const amount = parseFloat(repaymentForm.amount);
    const borrower = outstanding.find(
      (loan) => String(loan.member_id) === String(repaymentForm.member_id)
    );
    if (!borrower || !Number.isFinite(amount) || amount <= 0) {
      toast.error('Select a borrower and enter a valid repayment amount');
      return;
    }
    if (amount > borrower.remaining_loan) {
      toast.error('Repayment cannot exceed the outstanding loan balance');
      return;
    }

    setRepaymentSubmitting(true);
    try {
      await loansAPI.repayLoan({
        member_id: Number(repaymentForm.member_id),
        amount,
        transaction_date: repaymentForm.transaction_date,
        description: repaymentForm.description,
      });
      toast.success('Loan repayment recorded');
      setRepaymentForm({
        member_id: '',
        amount: '',
        transaction_date: now.toISOString().slice(0, 10),
        description: '',
      });
      await fetchOutstanding();
      if (selectedMember === repaymentForm.member_id) {
        fetchMemberLoans(selectedMember);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record repayment');
    } finally {
      setRepaymentSubmitting(false);
    }
  };

  const selectedMemberObj = members.find((m) => String(m.id) === String(selectedMember));
  const repaymentBorrower = outstanding.find(
    (loan) => String(loan.member_id) === String(repaymentForm.member_id)
  );

  return (
    <div className="loan-management">
      <div className="page-header">
        <div>
          <h1>{standalone ? '💸 Loan Repayment' : '🏦 Loan Management'}</h1>
          <p className="page-subtitle">
            {standalone ? 'Record and track loan repayments' : 'Give loans and track repayments'}
          </p>
        </div>
      </div>

      {!standalone && (
        <div className="tabs">
          <button className={`tab ${tab === 'give' ? 'active' : ''}`} onClick={() => setTab('give')}>
            Give Loan
          </button>
          <button className={`tab ${tab === 'repay' ? 'active' : ''}`} onClick={() => setTab('repay')}>
            Repay Loan
          </button>
          <button className={`tab ${tab === 'outstanding' ? 'active' : ''}`} onClick={() => setTab('outstanding')}>
            Outstanding Loans ({outstanding.length})
          </button>
          <button className={`tab ${tab === 'member' ? 'active' : ''}`} onClick={() => setTab('member')}>
            Member Loan History
          </button>
        </div>
      )}

      {tab === 'give' && (
        <div className="card">
          <div className="card-header">Give Loan to Member</div>
          <form onSubmit={handleGiveLoan} className="loan-form">
            <div className="form-group">
              <label className="form-label">Member *</label>
              <select
                className="form-control"
                value={form.member_id}
                onChange={(e) => {
                  const borrowerId = e.target.value;
                  setForm((current) => ({
                    ...current,
                    member_id: borrowerId,
                    lender_member_ids: current.lender_member_ids.filter(
                      (id) => String(id) !== borrowerId
                    ),
                  }));
                }}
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
            <div className="form-group">
              <label className="form-label">Lenders (optional)</label>
              <p className="text-muted">
                Select the society members providing this loan. Repayments are tracked as the borrower's combined balance.
              </p>
              <div className="loan-contributors-list">
                {!form.member_id ? (
                  <span className="text-muted">Select a borrower to choose other members.</span>
                ) : members.filter((m) => String(m.id) !== String(form.member_id)).length === 0 ? (
                  <span className="text-muted">Select a borrower to choose other members.</span>
                ) : (
                  members
                    .filter((m) => String(m.id) !== String(form.member_id))
                    .map((m) => (
                      <label className="loan-contributor-option" key={m.id}>
                        <input
                          type="checkbox"
                          checked={form.lender_member_ids.includes(m.id)}
                          onChange={() => setForm((current) => ({
                            ...current,
                            lender_member_ids: current.lender_member_ids.includes(m.id)
                              ? current.lender_member_ids.filter((id) => id !== m.id)
                              : [...current.lender_member_ids, m.id],
                          }))}
                        />
                        <span>{m.member_id} — {m.full_name}</span>
                      </label>
                    ))
                )}
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Amount (₹) *</label>
                <input
                  type="number"
                  className="form-control"
                  min="1"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.transaction_date}
                  onChange={(e) => setForm({ ...form, transaction_date: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <input
                type="text"
                className="form-control"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Optional remarks"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : 'Record Loan'}
            </button>
          </form>
        </div>
      )}

      {tab === 'repay' && (
        <div className="card">
          <div className="card-header">Record Loan Repayment</div>
          {outstanding.length === 0 ? (
            <p className="text-muted">No outstanding loans to repay.</p>
          ) : (
            <form onSubmit={handleRepayLoan} className="loan-form">
              <div className="form-group">
                <label className="form-label">Borrower *</label>
                <select
                  className="form-control"
                  value={repaymentForm.member_id}
                  onChange={(e) => setRepaymentForm({ ...repaymentForm, member_id: e.target.value })}
                  required
                >
                  <option value="">Select borrower...</option>
                  {outstanding.map((loan) => (
                    <option key={loan.member_id} value={loan.member_id}>
                      {loan.member_code} — {loan.member_name}
                    </option>
                  ))}
                </select>
              </div>
              {repaymentBorrower && (
                <div className="alert alert-info">
                  Outstanding balance: {formatCurrency(repaymentBorrower.remaining_loan)}
                </div>
              )}
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Repayment Amount (₹) *</label>
                  <input
                    type="number"
                    className="form-control"
                    min="0.01"
                    max={repaymentBorrower?.remaining_loan}
                    step="0.01"
                    value={repaymentForm.amount}
                    onChange={(e) => setRepaymentForm({ ...repaymentForm, amount: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Date</label>
                  <input
                    type="date"
                    className="form-control"
                    value={repaymentForm.transaction_date}
                    onChange={(e) => setRepaymentForm({ ...repaymentForm, transaction_date: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <input
                  type="text"
                  className="form-control"
                  value={repaymentForm.description}
                  onChange={(e) => setRepaymentForm({ ...repaymentForm, description: e.target.value })}
                  placeholder="Optional remarks"
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={repaymentSubmitting}>
                {repaymentSubmitting ? 'Saving...' : 'Record Repayment'}
              </button>
              <p className="text-muted mt-2">
                This reduces the borrower's combined loan balance and does not change monthly collection records.
              </p>
            </form>
          )}
        </div>
      )}

      {tab === 'outstanding' && (
        <div className="card">
          <div className="card-header">
            Outstanding Loans — Total: {formatCurrency(totalOutstanding)}
          </div>
          {outstanding.length === 0 ? (
            <p className="text-muted">No outstanding loans. 🎉</p>
          ) : (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Mobile</th>
                    <th>Total Loan</th>
                    <th>Repaid</th>
                    <th>Remaining</th>
                  </tr>
                </thead>
                <tbody>
                  {outstanding.map((l) => (
                    <tr key={l.member_id}>
                      <td>
                        <strong>{l.member_name}</strong>
                        <br />
                        <small className="text-muted">{l.member_code}</small>
                      </td>
                      <td>{l.mobile}</td>
                      <td className="currency">{formatCurrency(l.total_loan_taken)}</td>
                      <td className="currency">{formatCurrency(l.total_loan_repaid)}</td>
                      <td className="currency text-danger">{formatCurrency(l.remaining_loan)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'member' && (
        <div className="card">
          <div className="card-header">Member Loan History</div>
          <div className="form-group">
            <label className="form-label">Select Member</label>
            <select
              className="form-control"
              value={selectedMember}
              onChange={(e) => {
                setSelectedMember(e.target.value);
                fetchMemberLoans(e.target.value);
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

          {loanBalance && (
            <div className="balance-summary">
              <div className="balance-item">
                <span>Total Loan Taken</span>
                <strong>{formatCurrency(loanBalance.total_loan_taken || 0)}</strong>
              </div>
              <div className="balance-item">
                <span>Total Repaid</span>
                <strong className="text-success">{formatCurrency(loanBalance.total_loan_repaid || 0)}</strong>
              </div>
              <div className="balance-item">
                <span>Remaining Loan</span>
                <strong className="text-danger">{formatCurrency(loanBalance.remaining_loan || 0)}</strong>
              </div>
            </div>
          )}

          {memberLoans.length > 0 && (
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Lenders</th>
                    <th>Description</th>
                    <th>Mode</th>
                  </tr>
                </thead>
                <tbody>
                  {memberLoans.map((l) => (
                    <tr key={l.id}>
                      <td>{formatDate(l.transaction_date)}</td>
                      <td>
                        <span className={`badge ${l.transaction_type === 'loan_given' ? 'badge-danger' : 'badge-success'}`}>
                          {l.transaction_type === 'loan_given' ? 'Loan Given' : 'Repayment'}
                        </span>
                      </td>
                      <td className="currency">{formatCurrency(l.amount)}</td>
                      <td>{l.lenders?.map((lender) => `${lender.member_code} — ${lender.full_name}`).join(', ') || '-'}</td>
                      <td>{l.description || '-'}</td>
                      <td>{l.payment_mode || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {selectedMember && memberLoans.length === 0 && (
            <p className="text-muted">No loan transactions for {selectedMemberObj?.full_name}.</p>
          )}
        </div>
      )}
    </div>
  );
};

export default LoanManagement;
