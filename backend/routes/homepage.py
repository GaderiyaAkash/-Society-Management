"""
Homepage/Public Routes
"""
from flask import Blueprint, jsonify
from models import db, SocietySettings, CommitteeMember, Announcement, Event
from datetime import date
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('homepage', __name__, url_prefix='/api/public')


@bp.route('/society-info', methods=['GET'])
def get_society_info():
    """Get public society information"""
    try:
        settings = SocietySettings.query.first()
        
        if not settings:
            return jsonify({'error': 'Society settings not configured'}), 404
        
        return jsonify({
            'success': True,
            'society': {
                'name': settings.society_name,
                'name_hi': settings.society_name_hi,
                'name_gu': settings.society_name_gu,
                'address': settings.address,
                'contact_number': settings.contact_number,
                'email': settings.email
            }
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching society info: {str(e)}")
        return jsonify({'error': 'Failed to fetch society info'}), 500


@bp.route('/committee', methods=['GET'])
def get_committee_members():
    """Get committee members for homepage display"""
    try:
        members = CommitteeMember.query.filter_by(is_active=True).order_by(CommitteeMember.display_order).all()
        
        committee_list = [{
            'full_name': m.full_name,
            'position': m.position,
            'position_hi': m.position_hi,
            'position_gu': m.position_gu,
            'photo_path': m.photo_path,
            'mobile': m.mobile,
            'email': m.email
        } for m in members]
        
        return jsonify({
            'success': True,
            'committee': committee_list
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching committee: {str(e)}")
        return jsonify({'error': 'Failed to fetch committee'}), 500


@bp.route('/announcements', methods=['GET'])
def get_announcements():
    """Get active announcements"""
    try:
        today = date.today()
        
        announcements = Announcement.query.filter(
            Announcement.is_active == True,
            (Announcement.expiry_date.is_(None)) | (Announcement.expiry_date >= today)
        ).order_by(Announcement.announcement_date.desc()).limit(10).all()
        
        announcement_list = [{
            'title': a.title,
            'title_hi': a.title_hi,
            'title_gu': a.title_gu,
            'content': a.content,
            'content_hi': a.content_hi,
            'content_gu': a.content_gu,
            'announcement_date': a.announcement_date.isoformat()
        } for a in announcements]
        
        return jsonify({
            'success': True,
            'announcements': announcement_list
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching announcements: {str(e)}")
        return jsonify({'error': 'Failed to fetch announcements'}), 500


@bp.route('/events', methods=['GET'])
def get_upcoming_events():
    """Get upcoming events"""
    try:
        today = date.today()
        
        events = Event.query.filter(
            Event.is_active == True,
            Event.event_date >= today
        ).order_by(Event.event_date).limit(10).all()
        
        event_list = [{
            'event_name': e.event_name,
            'event_name_hi': e.event_name_hi,
            'event_name_gu': e.event_name_gu,
            'description': e.description,
            'description_hi': e.description_hi,
            'description_gu': e.description_gu,
            'event_date': e.event_date.isoformat(),
            'event_time': e.event_time.isoformat() if e.event_time else None,
            'venue': e.venue
        } for e in events]
        
        return jsonify({
            'success': True,
            'events': event_list
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching events: {str(e)}")
        return jsonify({'error': 'Failed to fetch events'}), 500
