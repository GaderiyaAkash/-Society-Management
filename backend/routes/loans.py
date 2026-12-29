"""
Loan Management Routes
"""
from flask import Blueprint, request, jsonify, current_app
from flask_login import login_required, current_user
from models import db, LoanContributor, LoanTransaction, Member, AuditLog
from datetime import datetime, date
import math
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('loans', __name__, url_prefix='/api/loans')


@bp.route('/give-loan', methods=['POST'])
@login_required
def give_loan():
    """Record loan given to member"""
    try:
        data = request.get_json()
        try:
            member_id = int(data.get('member_id') or 0)
            amount = float(data.get('amount', 0))
        except (TypeError, ValueError):
            return jsonify({'error': 'Invalid loan details'}), 400

        transaction_date = data.get('transaction_date')
        description = data.get('description', '')
        lender_member_ids = data.get('lender_member_ids', [])
        
        if not member_id or not math.isfinite(amount) or amount <= 0:
            return jsonify({'error': 'Invalid loan details'}), 400

        if not isinstance(lender_member_ids, list) or any(
            not isinstance(lender_id, int) or isinstance(lender_id, bool)
            for lender_id in lender_member_ids
        ):
            return jsonify({'error': 'Lender member IDs must be a list of member IDs'}), 400

        if len(set(lender_member_ids)) != len(lender_member_ids):
            return jsonify({'error': 'A lender can only be selected once'}), 400

        if member_id in lender_member_ids:
            return jsonify({'error': 'The borrower cannot be listed as their own lender'}), 400
        
        # Check if member exists
        member = Member.query.get(member_id)
        if not member:
            return jsonify({'error': 'Member not found'}), 404

        lenders = Member.query.filter(
            Member.id.in_(lender_member_ids),
            Member.is_active.is_(True),
        ).all() if lender_member_ids else []
        if len(lenders) != len(lender_member_ids):
            return jsonify({'error': 'One or more selected lenders are not active members'}), 400
        
        # Create loan transaction
        loan = LoanTransaction(
            member_id=member_id,
            transaction_type='loan_given',
            amount=amount,
            transaction_date=datetime.strptime(transaction_date, '%Y-%m-%d').date() if transaction_date else date.today(),
            description=description,
            payment_mode='CASH',
            recorded_by=current_user.id
        )
        db.session.add(loan)
        db.session.flush()
        db.session.add_all([
            LoanContributor(
                loan_transaction_id=loan.id,
                lender_member_id=lender.id,
            )
            for lender in lenders
        ])
        
        # Create audit log
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='loan_given',
            table_name='loan_transactions',
            new_value=(
                f'Member: {member.member_id}, Amount: ₹{amount}, '
                f'Lenders: {", ".join(lender.member_id for lender in lenders) or "Society"}'
            ),
            ip_address=request.remote_addr
        )
        db.session.add(audit)
        
        db.session.commit()
        
        logger.info(f"Loan given to member {member.member_id}: ₹{amount}")
        
        return jsonify({
            'success': True,
            'message': 'Loan recorded successfully'
        }), 201
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error recording loan: {str(e)}")
        return jsonify({'error': 'Failed to record loan'}), 500


@bp.route('/repay-loan', methods=['POST'])
@login_required
def repay_loan():
    """Record a loan repayment without changing monthly collections."""
    try:
        data = request.get_json()
        try:
            member_id = int(data.get('member_id') or 0)
            amount = float(data.get('amount', 0))
            transaction_date = (
                datetime.strptime(data['transaction_date'], '%Y-%m-%d').date()
                if data.get('transaction_date')
                else date.today()
            )
        except (TypeError, ValueError):
            return jsonify({'error': 'Invalid repayment details'}), 400

        if not member_id or not math.isfinite(amount) or amount <= 0:
            return jsonify({'error': 'Enter a valid member and repayment amount'}), 400

        member = Member.query.get(member_id)
        if not member:
            return jsonify({'error': 'Member not found'}), 404

        balance = current_app.calculation_service.calculate_member_loan_balance(member.id)
        remaining_loan = balance['remaining_loan']
        if remaining_loan <= 0:
            return jsonify({'error': 'This member has no outstanding loan'}), 400
        if amount > remaining_loan:
            return jsonify({
                'error': f'Repayment cannot exceed the outstanding balance of ₹{remaining_loan:.2f}'
            }), 400

        loan_transaction = LoanTransaction(
            member_id=member.id,
            transaction_type='loan_repayment',
            amount=amount,
            transaction_date=transaction_date,
            description=data.get('description', ''),
            payment_mode='CASH',
            recorded_by=current_user.id,
        )
        db.session.add(loan_transaction)
        db.session.add(AuditLog(
            admin_id=current_user.id,
            action_type='loan_repayment_recorded',
            table_name='loan_transactions',
            new_value=f'Member: {member.member_id}, Amount: ₹{amount}',
            ip_address=request.remote_addr,
        ))
        db.session.commit()

        return jsonify({
            'success': True,
            'message': 'Loan repayment recorded successfully',
            'remaining_loan': remaining_loan - amount,
        }), 201

    except Exception as e:
        db.session.rollback()
        logger.error(f"Error recording loan repayment: {str(e)}")
        return jsonify({'error': 'Failed to record loan repayment'}), 500


@bp.route('/member/<int:member_id>', methods=['GET'])
@login_required
def get_member_loans(member_id):
    """Get all loan transactions for a member"""
    try:
        loans = LoanTransaction.query.filter_by(member_id=member_id).order_by(LoanTransaction.transaction_date.desc()).all()
        
        loan_list = [{
            'id': loan.id,
            'transaction_type': loan.transaction_type,
            'amount': float(loan.amount),
            'transaction_date': loan.transaction_date.isoformat(),
            'description': loan.description,
            'payment_mode': loan.payment_mode,
            'lenders': [{
                'member_id': contributor.lender.id,
                'member_code': contributor.lender.member_id,
                'full_name': contributor.lender.full_name,
            } for contributor in loan.contributors]
        } for loan in loans]
        
        # Get balance
        balance = current_app.calculation_service.calculate_member_loan_balance(member_id)
        
        return jsonify({
            'success': True,
            'loans': loan_list,
            'balance': balance
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching member loans: {str(e)}")
        return jsonify({'error': 'Failed to fetch loans'}), 500


@bp.route('/outstanding', methods=['GET'])
@login_required
def get_outstanding_loans():
    """Get all members with outstanding loans"""
    try:
        # Outstanding balances remain payable even after a member is deactivated.
        members = Member.query.all()
        
        outstanding_list = []
        for member in members:
            balance = current_app.calculation_service.calculate_member_loan_balance(member.id)
            if balance['remaining_loan'] > 0:
                outstanding_list.append({
                    'member_id': member.id,
                    'member_code': member.member_id,
                    'member_name': member.full_name,
                    'mobile': member.mobile,
                    'total_loan_taken': balance['total_loan_taken'],
                    'total_loan_repaid': balance['total_loan_repaid'],
                    'remaining_loan': balance['remaining_loan']
                })
        
        # Sort by remaining loan descending
        outstanding_list.sort(key=lambda x: x['remaining_loan'], reverse=True)
        
        total_outstanding = sum(item['remaining_loan'] for item in outstanding_list)
        
        return jsonify({
            'success': True,
            'outstanding_loans': outstanding_list,
            'total_outstanding': total_outstanding,
            'count': len(outstanding_list)
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching outstanding loans: {str(e)}")
        return jsonify({'error': 'Failed to fetch outstanding loans'}), 500
