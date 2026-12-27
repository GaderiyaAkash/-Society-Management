"""
Fine Management Routes
"""
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from models import db, FineRecord, Member, AuditLog
from datetime import datetime, date
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('fines', __name__, url_prefix='/api/fines')


@bp.route('/add', methods=['POST'])
@login_required
def add_fine():
    """Add fine to member"""
    try:
        data = request.get_json()
        member_id = data.get('member_id')
        fine_amount = float(data.get('fine_amount', 0))
        fine_month = int(data.get('fine_month'))
        fine_year = int(data.get('fine_year'))
        reason = data.get('reason', '')
        
        if not member_id or fine_amount <= 0:
            return jsonify({'error': 'Invalid fine details'}), 400
        
        if not reason:
            return jsonify({'error': 'Fine reason is required'}), 400
        
        member = Member.query.get(member_id)
        if not member:
            return jsonify({'error': 'Member not found'}), 404
        
        fine = FineRecord(
            member_id=member_id,
            fine_amount=fine_amount,
            fine_month=fine_month,
            fine_year=fine_year,
            reason=reason,
            applied_date=date.today(),
            is_paid=False,
            recorded_by=current_user.id
        )
        
        db.session.add(fine)
        
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='fine_added',
            table_name='fine_records',
            new_value=f'Member: {member.member_id}, Amount: ₹{fine_amount}, Reason: {reason}',
            ip_address=request.remote_addr
        )
        db.session.add(audit)
        
        db.session.commit()
        
        logger.info(f"Fine added to member {member.member_id}: ₹{fine_amount}")
        
        return jsonify({
            'success': True,
            'message': 'Fine added successfully'
        }), 201
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error adding fine: {str(e)}")
        return jsonify({'error': 'Failed to add fine'}), 500


@bp.route('/member/<int:member_id>', methods=['GET'])
@login_required
def get_member_fines(member_id):
    """Get all fines for a member"""
    try:
        fines = FineRecord.query.filter_by(member_id=member_id).order_by(FineRecord.applied_date.desc()).all()
        
        fine_list = [{
            'id': fine.id,
            'fine_amount': float(fine.fine_amount),
            'fine_month': fine.fine_month,
            'fine_year': fine.fine_year,
            'reason': fine.reason,
            'applied_date': fine.applied_date.isoformat(),
            'is_paid': fine.is_paid,
            'payment_date': fine.payment_date.isoformat() if fine.payment_date else None
        } for fine in fines]
        
        return jsonify({
            'success': True,
            'fines': fine_list
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching fines: {str(e)}")
        return jsonify({'error': 'Failed to fetch fines'}), 500
