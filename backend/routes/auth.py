"""
Authentication routes
"""
from flask import Blueprint, request, jsonify, session, current_app
from flask_login import login_user, logout_user, login_required, current_user
from models import db, AdminUser, AuditLog
from itsdangerous import URLSafeTimedSerializer
import bcrypt
from datetime import datetime
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('auth', __name__, url_prefix='/api/auth')


@bp.route('/login', methods=['POST'])
def login():
    """Admin login endpoint"""
    return authenticate_admin(include_mobile_token=False)


@bp.route('/mobile-login', methods=['POST'])
def mobile_login():
    """Admin login endpoint for native clients."""
    return authenticate_admin(include_mobile_token=True)


def authenticate_admin(include_mobile_token: bool):
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({'error': 'Username and password are required'}), 400
        
        # Find user
        user = AdminUser.query.filter_by(username=username).first()
        
        if not user or not user.is_active:
            return jsonify({'error': 'Invalid credentials'}), 401
        
        # Verify password
        if not bcrypt.checkpw(password.encode('utf-8'), user.password_hash.encode('utf-8')):
            return jsonify({'error': 'Invalid credentials'}), 401
        
        if not include_mobile_token:
            login_user(user, remember=True)
        
        # Update last login
        user.last_login = datetime.utcnow()
        
        # Create audit log
        audit = AuditLog(
            admin_id=user.id,
            action_type='login',
            ip_address=request.remote_addr,
            user_agent=request.headers.get('User-Agent', '')
        )
        db.session.add(audit)
        db.session.commit()
        
        logger.info(f"User {username} logged in successfully")
        
        response = {
            'success': True,
            'user': {
                'id': user.id,
                'username': user.username,
                'full_name': user.full_name,
                'role': user.role,
                'email': user.email
            }
        }
        if include_mobile_token:
            response['access_token'] = URLSafeTimedSerializer(
                current_app.config['SECRET_KEY'],
                salt='samaj-mobile-auth'
            ).dumps({'user_id': user.id})

        return jsonify(response), 200
        
    except Exception as e:
        logger.error(f"Login error: {str(e)}")
        return jsonify({'error': 'Login failed'}), 500


@bp.route('/logout', methods=['POST'])
@login_required
def logout():
    """Admin logout endpoint"""
    try:
        # Create audit log
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='logout',
            ip_address=request.remote_addr,
            user_agent=request.headers.get('User-Agent', '')
        )
        db.session.add(audit)
        db.session.commit()
        
        logout_user()
        
        return jsonify({'success': True, 'message': 'Logged out successfully'}), 200
        
    except Exception as e:
        logger.error(f"Logout error: {str(e)}")
        return jsonify({'error': 'Logout failed'}), 500


@bp.route('/me', methods=['GET'])
@login_required
def get_current_user():
    """Get current logged-in user details"""
    return jsonify({
        'id': current_user.id,
        'username': current_user.username,
        'full_name': current_user.full_name,
        'role': current_user.role,
        'email': current_user.email,
        'mobile': current_user.mobile
    }), 200


@bp.route('/change-password', methods=['POST'])
@login_required
def change_password():
    """Change admin password"""
    try:
        data = request.get_json()
        old_password = data.get('old_password')
        new_password = data.get('new_password')
        
        if not old_password or not new_password:
            return jsonify({'error': 'Old and new passwords are required'}), 400
        
        if len(new_password) < 6:
            return jsonify({'error': 'New password must be at least 6 characters'}), 400
        
        # Verify old password
        if not bcrypt.checkpw(old_password.encode('utf-8'), current_user.password_hash.encode('utf-8')):
            return jsonify({'error': 'Current password is incorrect'}), 401
        
        # Hash new password
        new_hash = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
        current_user.password_hash = new_hash
        
        # Create audit log
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='password_change',
            ip_address=request.remote_addr
        )
        db.session.add(audit)
        db.session.commit()
        
        return jsonify({'success': True, 'message': 'Password changed successfully'}), 200
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Password change error: {str(e)}")
        return jsonify({'error': 'Failed to change password'}), 500
