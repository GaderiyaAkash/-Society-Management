"""
Financial Reports Routes
"""
from flask import Blueprint, jsonify, current_app
from flask_login import login_required
from models import db, MonthlyCollection, Member, LoanTransaction, FineRecord
from sqlalchemy import func, and_
from datetime import datetime, date
from dateutil.relativedelta import relativedelta
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('reports', __name__, url_prefix='/api/reports')


@bp.route('/monthly/<int:month>/<int:year>', methods=['GET'])
@login_required
def monthly_report(month, year):
    """Generate monthly collection report"""
    try:
        summary = current_app.calculation_service.calculate_monthly_summary(month, year)
        
        # Get detailed collections
        collections = db.session.query(
            MonthlyCollection, Member
        ).join(
            Member, MonthlyCollection.member_id == Member.id
        ).filter(
            and_(
                MonthlyCollection.collection_month == month,
                MonthlyCollection.collection_year == year
            )
        ).order_by(Member.full_name).all()
        
        details = []
        for collection, member in collections:
            loan_balance = current_app.calculation_service.calculate_member_loan_balance(member.id)
            details.append({
                'member_name': member.full_name,
                'member_id': member.member_id,
                'monthly_amount': float(collection.monthly_amount),
                'fine_amount': float(collection.fine_amount),
                'loan_repayment': float(collection.loan_repayment),
                'remaining_loan': loan_balance['remaining_loan'],
                'total_amount': collection.total_amount,
                'cash_received': float(collection.cash_received),
                'payment_status': collection.payment_status,
                'payment_date': collection.payment_date.isoformat() if collection.payment_date else None
            })
        
        return jsonify({
            'success': True,
            'month': month,
            'year': year,
            'summary': summary,
            'details': details
        }), 200
        
    except Exception as e:
        logger.error(f"Error generating monthly report: {str(e)}")
        return jsonify({'error': 'Failed to generate report'}), 500


@bp.route('/yearly/<int:year>', methods=['GET'])
@login_required
def yearly_report(year):
    """Generate yearly financial report"""
    try:
        monthly_summaries = []
        
        for month in range(1, 13):
            summary = current_app.calculation_service.calculate_monthly_summary(month, year)
            if summary.get('total_members', 0) > 0:
                monthly_summaries.append(summary)
        
        # Calculate yearly totals
        yearly_totals = {
            'total_expected': sum(s.get('total_expected', 0) for s in monthly_summaries),
            'total_collected': sum(s.get('total_collected', 0) for s in monthly_summaries),
            'total_pending': sum(s.get('total_pending', 0) for s in monthly_summaries),
        }
        
        return jsonify({
            'success': True,
            'year': year,
            'monthly_summaries': monthly_summaries,
            'yearly_totals': yearly_totals
        }), 200
        
    except Exception as e:
        logger.error(f"Error generating yearly report: {str(e)}")
        return jsonify({'error': 'Failed to generate report'}), 500


@bp.route('/member/<int:member_id>', methods=['GET'])
@login_required
def member_statement(member_id):
    """Generate complete financial statement for a member"""
    try:
        member = Member.query.get(member_id)
        if not member:
            return jsonify({'error': 'Member not found'}), 404
        
        # Get financial summary
        financial = current_app.calculation_service.calculate_member_financial_summary(member_id)
        
        # Get all collections
        collections = MonthlyCollection.query.filter_by(member_id=member_id).order_by(
            MonthlyCollection.collection_year.desc(),
            MonthlyCollection.collection_month.desc()
        ).all()
        
        collection_history = [{
            'month': c.collection_month,
            'year': c.collection_year,
            'monthly_amount': float(c.monthly_amount),
            'fine_amount': float(c.fine_amount),
            'loan_repayment': float(c.loan_repayment),
            'total_amount': c.total_amount,
            'cash_received': float(c.cash_received),
            'payment_status': c.payment_status,
            'payment_date': c.payment_date.isoformat() if c.payment_date else None
        } for c in collections]
        
        # Get loan history
        loans = LoanTransaction.query.filter_by(member_id=member_id).order_by(
            LoanTransaction.transaction_date.desc()
        ).all()
        
        loan_history = [{
            'transaction_type': l.transaction_type,
            'amount': float(l.amount),
            'transaction_date': l.transaction_date.isoformat(),
            'description': l.description
        } for l in loans]
        
        # Get fine history
        fines = FineRecord.query.filter_by(member_id=member_id).order_by(
            FineRecord.applied_date.desc()
        ).all()
        
        fine_history = [{
            'fine_amount': float(f.fine_amount),
            'fine_month': f.fine_month,
            'fine_year': f.fine_year,
            'reason': f.reason,
            'applied_date': f.applied_date.isoformat(),
            'is_paid': f.is_paid
        } for f in fines]
        
        return jsonify({
            'success': True,
            'member': {
                'id': member.id,
                'member_id': member.member_id,
                'full_name': member.full_name,
                'mobile': member.mobile,
                'joining_date': member.joining_date.isoformat() if member.joining_date else None,
                'is_active': member.is_active
            },
            'financial_summary': financial,
            'collection_history': collection_history,
            'loan_history': loan_history,
            'fine_history': fine_history
        }), 200
        
    except Exception as e:
        logger.error(f"Error generating member statement: {str(e)}")
        return jsonify({'error': 'Failed to generate statement'}), 500


@bp.route('/pending-payments', methods=['GET'])
@login_required
def pending_payments_report():
    """Get report of all pending payments"""
    try:
        # Get current month
        now = datetime.now()
        
        # Get all pending collections
        pending = db.session.query(
            MonthlyCollection, Member
        ).join(
            Member, MonthlyCollection.member_id == Member.id
        ).filter(
            and_(
                MonthlyCollection.payment_status.in_(['pending', 'partial']),
                Member.is_active == True
            )
        ).order_by(
            MonthlyCollection.collection_year.desc(),
            MonthlyCollection.collection_month.desc(),
            Member.full_name
        ).all()
        
        pending_list = []
        total_pending = 0
        
        for collection, member in pending:
            pending_amount = collection.total_amount - float(collection.cash_received)
            total_pending += pending_amount
            
            pending_list.append({
                'member_id': member.member_id,
                'member_name': member.full_name,
                'mobile': member.mobile,
                'month': collection.collection_month,
                'year': collection.collection_year,
                'total_amount': collection.total_amount,
                'cash_received': float(collection.cash_received),
                'pending_amount': pending_amount,
                'payment_status': collection.payment_status
            })
        
        return jsonify({
            'success': True,
            'pending_payments': pending_list,
            'total_pending': total_pending,
            'count': len(pending_list)
        }), 200
        
    except Exception as e:
        logger.error(f"Error generating pending payments report: {str(e)}")
        return jsonify({'error': 'Failed to generate report'}), 500
