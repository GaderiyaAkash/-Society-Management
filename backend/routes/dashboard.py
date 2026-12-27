"""
Admin Dashboard Routes
"""
from flask import Blueprint, jsonify, current_app
from flask_login import login_required
from models import db, Member, MonthlyCollection, LoanTransaction, WhatsAppLog
from datetime import datetime, date
from dateutil.relativedelta import relativedelta
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('dashboard', __name__, url_prefix='/api/dashboard')


@bp.route('/summary', methods=['GET'])
@login_required
def get_dashboard_summary():
    """Get complete dashboard summary"""
    try:
        # Get society financial summary
        summary = current_app.calculation_service.calculate_society_financial_summary()
        
        # Get current month summary
        now = datetime.now()
        current_month_summary = current_app.calculation_service.calculate_monthly_summary(now.month, now.year)
        
        # Get last 6 months data for charts
        monthly_trends = []
        for i in range(5, -1, -1):
            target_date = now - relativedelta(months=i)
            month_data = current_app.calculation_service.calculate_monthly_summary(target_date.month, target_date.year)
            monthly_trends.append(month_data)
        
        # Recent WhatsApp activity
        recent_whatsapp = WhatsAppLog.query.order_by(WhatsAppLog.created_at.desc()).limit(10).all()
        whatsapp_logs = [{
            'id': log.id,
            'member_id': log.member_id,
            'message_type': log.message_type,
            'status': log.status,
            'created_at': log.created_at.isoformat() if log.created_at else None
        } for log in recent_whatsapp]
        
        return jsonify({
            'success': True,
            'society_summary': summary,
            'current_month': current_month_summary,
            'monthly_trends': monthly_trends,
            'recent_whatsapp': whatsapp_logs
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching dashboard summary: {str(e)}")
        return jsonify({'error': 'Failed to fetch dashboard summary'}), 500
