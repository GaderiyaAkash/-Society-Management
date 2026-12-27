import React, { useState } from 'react';
import { collectionsAPI, formatCurrency } from '../../services/api';
import { toast } from 'react-toastify';
import './Modal.css';

const PaymentModal = ({ row, month, year, onClose, onSuccess }) => {
  const today = new Date().toISOString().split('T')[0];

  const [tab, setTab] = useState('payment');   // 'payment' | 'fine' | 'loan'
  const [cashReceived, setCashReceived]   = useState(row.cash_received || '');
  const [paymentDate, setPaymentDate]     = useState(row.payment_date || today);
  const [remarks, setRemarks]             = useState(row.remarks || '');
  const [fineAmount, setFineAmount]       = useState(row.fine_amount || '');
  const [repaymentAmount, setRepayment]   = useState(row.loan_repayment || '');
  const [loading, setLoading] = useState(false);

  const handlePaymentSave = async () => {
    setLoading(true);
    try {
      await collectionsAPI.recordPayment({
        collection_id: row.collection_id,
        cash_received: parseFloat(cashReceived) || 0,
        payment_date: paymentDate,
        remarks,
      });
      toast.success('Payment recorded. WhatsApp confirmation sent!');
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record payment');
    } finally {
      setLoading(false);
    }
  };

  const handleFineSave = async () => {
    setLoading(true);
    try {
      await collectionsAPI.addFine({
        collection_id: row.collection_id,
        fine_amount: parseFloat(fineAmount) || 0,
      });
      toast.success('Fine updated successfully');
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update fine');
    } finally {
      setLoading(false);
    }
  };

  const handleLoanSave = async () => {
    setLoading(true);
    try {
      await collectionsAPI.addLoanRepayment({
        collection_id: row.collection_id,
        repayment_amount: parseFloat(repaymentAmount) || 0,
      });
      toast.success('Loan repayment recorded');
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to record repayment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="modal-header">
          <div>
            <h3>{row.member_name}</h3>
            <p className="text-muted">
              {row.member_code} &nbsp;|&nbsp; Month: {month}/{year}
            </p>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        {/* Amount Summary Strip */}
        <div className="amount-strip">
          <div className="amount-strip-item">
            <span>Monthly</span>
            <strong>{formatCurrency(row.monthly_amount)}</strong>
          </div>
          <div className="amount-strip-item text-danger">
            <span>Fine</span>
            <strong>{formatCurrency(row.fine_amount)}</strong>
          </div>
          <div className="amount-strip-item">
            <span>Loan Submit</span>
            <strong>{formatCurrency(row.loan_repayment)}</strong>
          </div>
          <div className="amount-strip-item font-bold">
            <span>Total Due</span>
            <strong className="text-primary">{formatCurrency(row.total_amount)}</strong>
          </div>
          <div className="amount-strip-item text-success">
            <span>Received</span>
            <strong>{formatCurrency(row.cash_received)}</strong>
          </div>
        </div>

        {/* Tabs */}
        <div className="modal-tabs">
          <button className={`modal-tab ${tab === 'payment' ? 'active' : ''}`} onClick={() => setTab('payment')}>
            💵 Record Payment
          </button>
          <button className={`modal-tab ${tab === 'fine' ? 'active' : ''}`} onClick={() => setTab('fine')}>
            ⚠️ Fine
          </button>
          <button className={`modal-tab ${tab === 'loan' ? 'active' : ''}`} onClick={() => setTab('loan')}>
            🏦 Loan Repayment
          </button>
        </div>

        {/* Tab Content */}
        <div className="modal-body">
          {tab === 'payment' && (
            <div>
              <div className="alert alert-info">
                Payment Mode: <strong>CASH ONLY</strong>
              </div>
              <div className="form-group">
                <label className="form-label">Cash Received (₹)</label>
                <input
                  type="number"
                  className="form-control"
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  placeholder="Enter cash amount received"
                  min="0"
                  step="1"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Payment Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Remarks (Optional)</label>
                <textarea
                  className="form-control"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  rows={2}
                  placeholder="Any notes..."
                />
              </div>
              <button
                className="btn btn-primary btn-block"
                onClick={handlePaymentSave}
                disabled={loading}
              >
                {loading ? 'Saving...' : 'Save Payment & Send WhatsApp Confirmation'}
              </button>
            </div>
          )}

          {tab === 'fine' && (
            <div>
              <div className="form-group">
                <label className="form-label">Fine Amount (₹)</label>
                <input
                  type="number"
                  className="form-control"
                  value={fineAmount}
                  onChange={(e) => setFineAmount(e.target.value)}
                  placeholder="Enter fine amount"
                  min="0"
                  step="1"
                />
              </div>
              <p className="text-muted" style={{ fontSize: '0.875rem', marginBottom: '1rem' }}>
                Fine will be added to this member's total amount for {month}/{year}
              </p>
              <button
                className="btn btn-secondary btn-block"
                onClick={handleFineSave}
                disabled={loading}
              >
                {loading ? 'Saving...' : 'Update Fine'}
              </button>
            </div>
          )}

          {tab === 'loan' && (
            <div>
              <div className="form-group">
                <label className="form-label">Remaining Loan Balance</label>
                <div className="info-box">
                  <strong className="text-warning">{formatCurrency(row.remaining_loan)}</strong>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Loan Repayment Amount (₹)</label>
                <input
                  type="number"
                  className="form-control"
                  value={repaymentAmount}
                  onChange={(e) => setRepayment(e.target.value)}
                  placeholder="Enter repayment amount"
                  min="0"
                  step="1"
                />
              </div>
              <p className="text-muted" style={{ fontSize: '0.875rem', marginBottom: '1rem' }}>
                Payment mode: CASH ONLY. This will be added to this month's total.
              </p>
              <button
                className="btn btn-primary btn-block"
                onClick={handleLoanSave}
                disabled={loading}
              >
                {loading ? 'Saving...' : 'Record Loan Repayment'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentModal;
