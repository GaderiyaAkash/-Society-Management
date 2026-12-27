"""
WhatsApp Management Routes
"""
from flask import Blueprint, request, jsonify, current_app
from flask_login import login_required, current_user
from models import db, WhatsAppLog, Member, AuditLog
from datetime import datetime
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('whatsapp', __name__, url_prefix='/api/whatsapp')


@bp.route('/logs', methods=['GET'])
@login_required
def get_whatsapp_logs():
    """Get WhatsApp message logs"""
    try:
        status = request.args.get('status')
        member_id = request.args.get('member_id')
        limit = int(request.args.get('limit', 100))
        
        query = WhatsAppLog.query
        
        if status:
            query = query.filter_by(status=status)
        
        if member_id:
            query = query.filter_by(member_id=int(member_id))
        
        logs = query.order_by(WhatsAppLog.created_at.desc()).limit(limit).all()
        
        log_list = [{
            'id': log.id,
            'member_id': log.member_id,
            'message_type': log.message_type,
            'whatsapp_number': log.whatsapp_number,
            'collection_month': log.collection_month,
            'collection_year': log.collection_year,
            'status': log.status,
            'error_message': log.error_message,
            'sent_at': log.sent_at.isoformat() if log.sent_at else None,
            'created_at': log.created_at.isoformat() if log.created_at else None,
            'retry_count': log.retry_count
        } for log in logs]
        
        return jsonify({
            'success': True,
            'logs': log_list,
            'count': len(log_list)
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching WhatsApp logs: {str(e)}")
        return jsonify({'error': 'Failed to fetch logs'}), 500


@bp.route('/send-custom', methods=['POST'])
@login_required
def send_custom_message():
    """Send custom WhatsApp message to member"""
    try:
        if not current_app.whatsapp_service:
            return jsonify({'error': 'WhatsApp service not configured'}), 400
        
        data = request.get_json()
        member_id = data.get('member_id')
        message = data.get('message', '')
        
        if not member_id or not message:
            return jsonify({'error': 'Member ID and message are required'}), 400
        
        member = Member.query.get(member_id)
        if not member:
            return jsonify({'error': 'Member not found'}), 404
        
        whatsapp_number = member.whatsapp_number or member.mobile
        
        success, message_id, error = current_app.whatsapp_service.send_text_message(whatsapp_number, message)
        
        # Log the message
        log = WhatsAppLog(
            member_id=member_id,
            message_type='general',
            message_content=message,
            whatsapp_number=whatsapp_number,
            status='sent' if success else 'failed',
            whatsapp_message_id=message_id,
            error_message=error,
            sent_at=datetime.now() if success else None
        )
        db.session.add(log)
        
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='whatsapp_message_sent',
            new_value=f'Member: {member.member_id}',
            ip_address=request.remote_addr
        )
        db.session.add(audit)
        
        db.session.commit()
        
        if success:
            return jsonify({
                'success': True,
                'message': 'WhatsApp message sent successfully'
            }), 200
        else:
            return jsonify({
                'success': False,
                'error': error
            }), 400
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error sending WhatsApp message: {str(e)}")
        return jsonify({'error': 'Failed to send message'}), 500


@bp.route('/retry/<int:log_id>', methods=['POST'])
@login_required
def retry_failed_message(log_id):
    """Retry sending a failed WhatsApp message"""
    try:
        if not current_app.whatsapp_service:
            return jsonify({'error': 'WhatsApp service not configured'}), 400
        
        log = WhatsAppLog.query.get(log_id)
        if not log:
            return jsonify({'error': 'Log not found'}), 404
        
        if log.status == 'sent':
            return jsonify({'error': 'Message already sent'}), 400
        
        # Retry sending
        success, message_id, error = current_app.whatsapp_service.send_text_message(
            log.whatsapp_number,
            log.message_content
        )
        
        # Update log
        log.status = 'sent' if success else 'failed'
        log.whatsapp_message_id = message_id if success else log.whatsapp_message_id
        log.error_message = error
        log.sent_at = datetime.now() if success else None
        log.retry_count += 1
        
        db.session.commit()
        
        return jsonify({
            'success': success,
            'message': 'Message sent successfully' if success else f'Failed to send: {error}'
        }), 200 if success else 400
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error retrying message: {str(e)}")
        return jsonify({'error': 'Failed to retry message'}), 500
