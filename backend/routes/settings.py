"""
Society Settings Routes
"""
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from models import db, SocietySettings, AuditLog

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
        'address': settings.address,
        'contact_number': settings.contact_number,
        'email': settings.email,
        'timezone': settings.timezone,
        'language_default': settings.language_default,
    }), 200


@bp.route('/', methods=['PUT'])
@login_required
def update_settings():
    """Update society settings"""
    if current_user.role not in ('super_admin', 'admin'):
        return jsonify({'error': 'Permission denied'}), 403

    data = request.get_json()
    settings = SocietySettings.query.first()
    if not settings:
        settings = SocietySettings()
        db.session.add(settings)

    settings.society_name    = data.get('society_name', settings.society_name)
    settings.society_name_hi = data.get('society_name_hi', settings.society_name_hi)
    settings.society_name_gu = data.get('society_name_gu', settings.society_name_gu)
    settings.monthly_amount  = float(data.get('monthly_amount', settings.monthly_amount))
    settings.collection_due_date = int(data.get('collection_due_date', settings.collection_due_date))
    settings.address         = data.get('address', settings.address)
    settings.contact_number  = data.get('contact_number', settings.contact_number)
    settings.email           = data.get('email', settings.email)
    settings.language_default = data.get('language_default', settings.language_default)

    db.session.add(AuditLog(
        admin_id=current_user.id,
        action_type='settings_updated',
        ip_address=request.remote_addr
    ))
    db.session.commit()

    return jsonify({'success': True, 'message': 'Settings saved successfully'}), 200
