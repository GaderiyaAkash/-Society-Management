"""
Member Management Routes
"""
from flask import Blueprint, request, jsonify, current_app
from flask_login import login_required, current_user
from models import db, Member, AuditLog
from sqlalchemy import or_
from datetime import datetime, date
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('members', __name__, url_prefix='/api/members')


def find_duplicate_contact(mobile, whatsapp_number, exclude_member_id=None):
    numbers = {number for number in (mobile, whatsapp_number) if number}
    if not numbers:
        return None

    query = Member.query.filter(
        or_(
            Member.mobile.in_(numbers),
            Member.whatsapp_number.in_(numbers),
        )
    )
    if exclude_member_id is not None:
        query = query.filter(Member.id != exclude_member_id)
    return query.first()


@bp.route('/', methods=['GET'])
@login_required
def get_all_members():
    """Get all members with optional filtering"""
    try:
        # Get query parameters
        is_active = request.args.get('is_active')
        search = request.args.get('search', '')
        
        # Build query
        query = Member.query
        
        if is_active is not None:
            query = query.filter_by(is_active=is_active == 'true')
        
        if search:
            query = query.filter(
                (Member.full_name.like(f'%{search}%')) |
                (Member.member_id.like(f'%{search}%')) |
                (Member.mobile.like(f'%{search}%'))
            )
        
        members = query.order_by(Member.full_name).all()
        
        # Build response
        members_list = []
        for member in members:
            # Get financial summary
            financial = current_app.calculation_service.calculate_member_financial_summary(member.id)
            
            members_list.append({
                'id': member.id,
                'member_id': member.member_id,
                'full_name': member.full_name,
                'mobile': member.mobile,
                'whatsapp_number': member.whatsapp_number,
                'address': member.address,
                'city': member.city,
                'state': member.state,
                'pincode': member.pincode,
                'joining_date': member.joining_date.isoformat() if member.joining_date else None,
                'is_active': member.is_active,
                'total_paid': financial.get('total_paid', 0),
                'total_pending': financial.get('total_pending', 0),
                'remaining_loan': financial.get('loan_balance', {}).get('remaining_loan', 0)
            })
        
        return jsonify({
            'success': True,
            'members': members_list,
            'count': len(members_list)
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching members: {str(e)}")
        return jsonify({'error': 'Failed to fetch members'}), 500


@bp.route('/<int:member_id>', methods=['GET'])
@login_required
def get_member(member_id):
    """Get single member details with financial summary"""
    try:
        member = Member.query.get(member_id)
        if not member:
            return jsonify({'error': 'Member not found'}), 404
        
        # Get financial summary
        financial = current_app.calculation_service.calculate_member_financial_summary(member.id)
        
        return jsonify({
            'success': True,
            'member': {
                'id': member.id,
                'member_id': member.member_id,
                'full_name': member.full_name,
                'mobile': member.mobile,
                'whatsapp_number': member.whatsapp_number,
                'address': member.address,
                'city': member.city,
                'state': member.state,
                'pincode': member.pincode,
                'aadhar_number': member.aadhar_number,
                'joining_date': member.joining_date.isoformat() if member.joining_date else None,
                'is_active': member.is_active,
                'created_at': member.created_at.isoformat() if member.created_at else None
            },
            'financial': financial
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching member: {str(e)}")
        return jsonify({'error': 'Failed to fetch member'}), 500


@bp.route('/add', methods=['POST'])
@login_required
def add_member():
    """Add new member with auto-generated member ID"""
    try:
        data = request.get_json()
        
        # Validate required fields
        full_name = data.get('full_name', '').strip()
        mobile = data.get('mobile', '').strip()
        whatsapp_number = data.get('whatsapp_number', '').strip() or mobile
        
        if not full_name:
            return jsonify({'error': 'Member name is required'}), 400
        
        if not mobile:
            return jsonify({'error': 'Mobile number is required'}), 400
        
        if find_duplicate_contact(mobile, whatsapp_number):
            return jsonify({
                'error': 'Mobile or WhatsApp number is already registered to another member'
            }), 400
        
        # Generate member ID
        member_id = generate_member_id()
        
        # Create member
        member = Member(
            member_id=member_id,
            full_name=full_name,
            mobile=mobile,
            whatsapp_number=whatsapp_number,
            address=data.get('address', ''),
            city=data.get('city', ''),
            state=data.get('state', 'Gujarat'),
            pincode=data.get('pincode', ''),
            aadhar_number=data.get('aadhar_number', ''),
            joining_date=datetime.strptime(data.get('joining_date'), '%Y-%m-%d').date() if data.get('joining_date') else date.today(),
            is_active=True,
            created_by=current_user.id
        )
        
        db.session.add(member)
        
        # Create audit log
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='member_added',
            table_name='members',
            new_value=f'Member: {full_name}, ID: {member_id}',
            ip_address=request.remote_addr
        )
        db.session.add(audit)
        
        db.session.commit()
        
        logger.info(f"New member added: {member_id} - {full_name}")
        
        return jsonify({
            'success': True,
            'message': 'Member added successfully',
            'member_id': member.id,
            'member_code': member_id
        }), 201
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error adding member: {str(e)}")
        return jsonify({'error': 'Failed to add member'}), 500


@bp.route('/<int:member_id>', methods=['PUT'])
@login_required
def update_member(member_id):
    """Update member details"""
    try:
        member = Member.query.get(member_id)
        if not member:
            return jsonify({'error': 'Member not found'}), 404
        
        data = request.get_json()
        
        # Update fields
        old_values = f'Name: {member.full_name}, Mobile: {member.mobile}'
        mobile = data.get('mobile', member.mobile).strip()
        whatsapp_number = data.get('whatsapp_number', member.whatsapp_number)
        whatsapp_number = whatsapp_number.strip() if whatsapp_number else ''

        if not mobile:
            return jsonify({'error': 'Mobile number is required'}), 400

        if find_duplicate_contact(mobile, whatsapp_number, exclude_member_id=member.id):
            return jsonify({
                'error': 'Mobile or WhatsApp number is already registered to another member'
            }), 400
        
        member.full_name = data.get('full_name', member.full_name)
        member.mobile = mobile
        member.whatsapp_number = whatsapp_number or None
        member.address = data.get('address', member.address)
        member.city = data.get('city', member.city)
        member.state = data.get('state', member.state)
        member.pincode = data.get('pincode', member.pincode)
        member.aadhar_number = data.get('aadhar_number', member.aadhar_number)
        
        new_values = f'Name: {member.full_name}, Mobile: {member.mobile}'
        
        # Create audit log
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='member_updated',
            table_name='members',
            record_id=member_id,
            old_value=old_values,
            new_value=new_values,
            ip_address=request.remote_addr
        )
        db.session.add(audit)
        
        db.session.commit()
        
        logger.info(f"Member updated: {member.member_id}")
        
        return jsonify({
            'success': True,
            'message': 'Member updated successfully'
        }), 200
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error updating member: {str(e)}")
        return jsonify({'error': 'Failed to update member'}), 500


@bp.route('/<int:member_id>', methods=['DELETE'])
@login_required
def delete_member(member_id):
    """Permanently delete a member and their linked records."""
    if current_user.role not in ('super_admin', 'admin'):
        return jsonify({'error': 'Permission denied'}), 403

    try:
        member = Member.query.get(member_id)
        if not member:
            return jsonify({'error': 'Member not found'}), 404

        deleted_member = f'Member: {member.full_name}, ID: {member.member_id}'
        db.session.add(AuditLog(
            admin_id=current_user.id,
            action_type='member_deleted',
            table_name='members',
            record_id=member.id,
            old_value=deleted_member,
            ip_address=request.remote_addr
        ))
        db.session.delete(member)
        db.session.commit()

        logger.info(f"Member permanently deleted: {member.member_id}")
        return jsonify({
            'success': True,
            'message': 'Member and linked records deleted permanently'
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error(f"Error deleting member {member_id}: {str(e)}")
        return jsonify({'error': 'Failed to delete member'}), 500


@bp.route('/<int:member_id>/toggle-status', methods=['POST'])
@login_required
def toggle_member_status(member_id):
    """Activate or deactivate member"""
    try:
        member = Member.query.get(member_id)
        if not member:
            return jsonify({'error': 'Member not found'}), 404
        
        # Toggle status
        member.is_active = not member.is_active
        
        if not member.is_active:
            member.deactivation_date = date.today()
        else:
            member.deactivation_date = None
        
        # Create audit log
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='member_status_changed',
            table_name='members',
            record_id=member_id,
            new_value=f'Active: {member.is_active}',
            ip_address=request.remote_addr
        )
        db.session.add(audit)
        
        db.session.commit()
        
        logger.info(f"Member {member.member_id} status changed to: {member.is_active}")
        
        return jsonify({
            'success': True,
            'message': f'Member {"activated" if member.is_active else "deactivated"} successfully',
            'is_active': member.is_active
        }), 200
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error toggling member status: {str(e)}")
        return jsonify({'error': 'Failed to change member status'}), 500


def generate_member_id():
    """Generate unique member ID in format: MEM001, MEM002, etc."""
    # Get last member ID
    last_member = Member.query.order_by(Member.id.desc()).first()
    
    if not last_member or not last_member.member_id:
        return 'MEM001'
    
    # Extract number from last ID
    try:
        last_num = int(last_member.member_id[3:])
        new_num = last_num + 1
        return f'MEM{new_num:03d}'
    except:
        # If parsing fails, count total members
        count = Member.query.count()
        return f'MEM{count + 1:03d}'
