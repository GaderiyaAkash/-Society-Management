"""
Society Settings Routes
"""
from flask import Blueprint, request, jsonify, current_app
from flask_login import login_required, current_user
from models import db, SocietySettings, AuditLog
from services.whatsapp_service import WhatsAppService
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('settings', __name__, url_prefix='/api/settings')


@bp.route('/', methods=['GET'])
@login_required
def get_settings():
    """Get current society settings"""
    settings = SocietySettings.query.first()
    if not settings:
        return jsonify({'error': 'Settings not found'}), 404

    return jsonify({
        'society_name': settings.society_name,
        'society_name_hi': settings.society_name_hi,
        'society_name_gu': settings.society_name_gu,
        'monthly_amount': float(settings.monthly_amount),
        'collection_due_date': settings.collection_due_date,
        'reminder_date': settings.reminder_date,
        'address': settings.address,
        'contact_number': settings.contact_number,
        'email': settings.email,
        'timezone': settings.timezone,
        'language_default': settings.language_default,
        'whatsapp_configured': bool(settings.whatsapp_access_token and settings.whatsapp_phone_number_id),
        'whatsapp_configuration_allowed': not current_app.config['DEMO_MODE'],
    }), 200


@bp.route('/', methods=['PUT'])
@login_required
def update_settings():
    """Update society settings"""
    if current_user.role not in ('super_admin', 'admin'):
        return jsonify({'error': 'Permission denied'}), 403

    data = request.get_json()
    whatsapp_credentials = (
        'whatsapp_access_token',
        'whatsapp_phone_number_id',
        'whatsapp_business_id',
    )
    if current_app.config['DEMO_MODE'] and any(data.get(key) for key in whatsapp_credentials):
        return jsonify({
            'error': 'WhatsApp is disabled in the public demo. Configure it in a private production deployment.'
        }), 403

    settings = SocietySettings.query.first()
    if not settings:
        settings = SocietySettings()
        db.session.add(settings)

    settings.society_name    = data.get('society_name', settings.society_name)
    settings.society_name_hi = data.get('society_name_hi', settings.society_name_hi)
    settings.society_name_gu = data.get('society_name_gu', settings.society_name_gu)
    settings.monthly_amount  = float(data.get('monthly_amount', settings.monthly_amount))
    settings.collection_due_date = int(data.get('collection_due_date', settings.collection_due_date))
    settings.reminder_date   = int(data.get('reminder_date', settings.reminder_date))
    settings.address         = data.get('address', settings.address)
    settings.contact_number  = data.get('contact_number', settings.contact_number)
    settings.email           = data.get('email', settings.email)
    settings.language_default = data.get('language_default', settings.language_default)

    # WhatsApp credentials (only update if provided)
    if data.get('whatsapp_access_token'):
        settings.whatsapp_access_token = data['whatsapp_access_token']
    if data.get('whatsapp_phone_number_id'):
        settings.whatsapp_phone_number_id = data['whatsapp_phone_number_id']
    if data.get('whatsapp_business_id'):
        settings.whatsapp_business_id = data['whatsapp_business_id']

    db.session.add(AuditLog(
        admin_id=current_user.id,
        action_type='settings_updated',
        ip_address=request.remote_addr
    ))
    db.session.commit()

    # Reinitialise WhatsApp service with updated credentials
    if (
        not current_app.config['DEMO_MODE']
        and settings.whatsapp_access_token
        and settings.whatsapp_phone_number_id
    ):
        current_app.whatsapp_service = WhatsAppService(
            settings.whatsapp_access_token,
            settings.whatsapp_phone_number_id
        )
        logger.info("WhatsApp service re-initialised with updated credentials")

    return jsonify({'success': True, 'message': 'Settings saved successfully'}), 200


@bp.route('/test-whatsapp', methods=['POST'])
@login_required
def test_whatsapp():
    """Send a test WhatsApp message to verify credentials"""
    if current_app.config['DEMO_MODE']:
        return jsonify({
            'error': 'WhatsApp is disabled in the public demo. Configure it in a private production deployment.'
        }), 403

    data = request.get_json()
    test_number = data.get('test_number', '').strip()

    if not test_number:
        return jsonify({'error': 'Test number is required'}), 400

    if not current_app.whatsapp_service:
        return jsonify({'error': 'WhatsApp service not configured. Save credentials first.'}), 400

    success, msg_id, error = current_app.whatsapp_service.send_text_message(
        test_number,
        "Namaste! This is a test message from Samaj Society Management System. ✅"
    )

    if success:
        return jsonify({'success': True, 'message': 'Test message sent!', 'message_id': msg_id}), 200
    else:
        return jsonify({'success': False, 'error': error}), 400
