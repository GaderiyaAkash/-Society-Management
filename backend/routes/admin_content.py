"""
Admin content management routes:
  - Announcements
  - Events
  - Committee members
"""
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from models import db, Announcement, Event, CommitteeMember, AuditLog
from datetime import datetime, date
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('admin_content', __name__, url_prefix='/api/admin')


# ─── Announcements ────────────────────────────────────────────────────────────

@bp.route('/announcements', methods=['GET'])
@login_required
def list_announcements():
    rows = Announcement.query.order_by(Announcement.announcement_date.desc()).all()
    return jsonify({'announcements': [_ann(a) for a in rows]}), 200


@bp.route('/announcements', methods=['POST'])
@login_required
def add_announcement():
    d = request.get_json()
    ann = Announcement(
        title=d['title'], title_hi=d.get('title_hi'), title_gu=d.get('title_gu'),
        content=d['content'], content_hi=d.get('content_hi'), content_gu=d.get('content_gu'),
        announcement_date=datetime.strptime(d['announcement_date'], '%Y-%m-%d').date(),
        expiry_date=datetime.strptime(d['expiry_date'], '%Y-%m-%d').date() if d.get('expiry_date') else None,
        is_active=d.get('is_active', True),
        created_by=current_user.id,
    )
    db.session.add(ann)
    _audit('announcement_added', new_value=d['title'])
    db.session.commit()
    return jsonify({'success': True, 'id': ann.id}), 201


@bp.route('/announcements/<int:ann_id>', methods=['PUT'])
@login_required
def update_announcement(ann_id):
    ann = Announcement.query.get_or_404(ann_id)
    d = request.get_json()
    ann.title = d.get('title', ann.title)
    ann.title_hi = d.get('title_hi', ann.title_hi)
    ann.title_gu = d.get('title_gu', ann.title_gu)
    ann.content = d.get('content', ann.content)
    ann.content_hi = d.get('content_hi', ann.content_hi)
    ann.content_gu = d.get('content_gu', ann.content_gu)
    ann.announcement_date = datetime.strptime(d['announcement_date'], '%Y-%m-%d').date() if d.get('announcement_date') else ann.announcement_date
    ann.expiry_date = datetime.strptime(d['expiry_date'], '%Y-%m-%d').date() if d.get('expiry_date') else None
    ann.is_active = d.get('is_active', ann.is_active)
    _audit('announcement_updated', record_id=ann_id)
    db.session.commit()
    return jsonify({'success': True}), 200


@bp.route('/announcements/<int:ann_id>/toggle', methods=['POST'])
@login_required
def toggle_announcement(ann_id):
    ann = Announcement.query.get_or_404(ann_id)
    ann.is_active = not ann.is_active
    db.session.commit()
    return jsonify({'success': True, 'is_active': ann.is_active}), 200


def _ann(a):
    return {
        'id': a.id, 'title': a.title, 'title_hi': a.title_hi, 'title_gu': a.title_gu,
        'content': a.content, 'content_hi': a.content_hi, 'content_gu': a.content_gu,
        'announcement_date': a.announcement_date.isoformat() if a.announcement_date else None,
        'expiry_date': a.expiry_date.isoformat() if a.expiry_date else None,
        'is_active': a.is_active,
    }


# ─── Events ───────────────────────────────────────────────────────────────────

@bp.route('/events', methods=['GET'])
@login_required
def list_events():
    rows = Event.query.order_by(Event.event_date.desc()).all()
    return jsonify({'events': [_ev(e) for e in rows]}), 200


@bp.route('/events', methods=['POST'])
@login_required
def add_event():
    d = request.get_json()
    ev = Event(
        event_name=d['event_name'], event_name_hi=d.get('event_name_hi'), event_name_gu=d.get('event_name_gu'),
        description=d.get('description'), description_hi=d.get('description_hi'), description_gu=d.get('description_gu'),
        event_date=datetime.strptime(d['event_date'], '%Y-%m-%d').date(),
        event_time=datetime.strptime(d['event_time'], '%H:%M').time() if d.get('event_time') else None,
        venue=d.get('venue'), is_active=d.get('is_active', True), created_by=current_user.id,
    )
    db.session.add(ev)
    _audit('event_added', new_value=d['event_name'])
    db.session.commit()
    return jsonify({'success': True, 'id': ev.id}), 201


@bp.route('/events/<int:ev_id>', methods=['PUT'])
@login_required
def update_event(ev_id):
    ev = Event.query.get_or_404(ev_id)
    d = request.get_json()
    ev.event_name = d.get('event_name', ev.event_name)
    ev.event_name_hi = d.get('event_name_hi', ev.event_name_hi)
    ev.event_name_gu = d.get('event_name_gu', ev.event_name_gu)
    ev.description = d.get('description', ev.description)
    ev.description_hi = d.get('description_hi', ev.description_hi)
    ev.description_gu = d.get('description_gu', ev.description_gu)
    ev.event_date = datetime.strptime(d['event_date'], '%Y-%m-%d').date() if d.get('event_date') else ev.event_date
    ev.event_time = datetime.strptime(d['event_time'], '%H:%M').time() if d.get('event_time') else None
    ev.venue = d.get('venue', ev.venue)
    ev.is_active = d.get('is_active', ev.is_active)
    _audit('event_updated', record_id=ev_id)
    db.session.commit()
    return jsonify({'success': True}), 200


@bp.route('/events/<int:ev_id>/toggle', methods=['POST'])
@login_required
def toggle_event(ev_id):
    ev = Event.query.get_or_404(ev_id)
    ev.is_active = not ev.is_active
    db.session.commit()
    return jsonify({'success': True, 'is_active': ev.is_active}), 200


def _ev(e):
    return {
        'id': e.id, 'event_name': e.event_name, 'event_name_hi': e.event_name_hi,
        'event_name_gu': e.event_name_gu, 'description': e.description,
        'description_hi': e.description_hi, 'description_gu': e.description_gu,
        'event_date': e.event_date.isoformat() if e.event_date else None,
        'event_time': e.event_time.strftime('%H:%M') if e.event_time else None,
        'venue': e.venue, 'is_active': e.is_active,
    }


# ─── Committee ────────────────────────────────────────────────────────────────

@bp.route('/committee', methods=['GET'])
@login_required
def list_committee():
    rows = CommitteeMember.query.order_by(CommitteeMember.display_order).all()
    return jsonify({'committee': [_cm(m) for m in rows]}), 200


@bp.route('/committee', methods=['POST'])
@login_required
def add_committee():
    d = request.get_json()
    if not d.get('full_name') or not d.get('position'):
        return jsonify({'error': 'Name and position required'}), 400
    m = CommitteeMember(
        full_name=d['full_name'], position=d['position'],
        position_hi=d.get('position_hi'), position_gu=d.get('position_gu'),
        mobile=d.get('mobile'), email=d.get('email'),
        display_order=int(d.get('display_order', 0)),
        is_active=d.get('is_active', True),
    )
    db.session.add(m)
    _audit('committee_member_added', new_value=d['full_name'])
    db.session.commit()
    return jsonify({'success': True, 'id': m.id}), 201


@bp.route('/committee/<int:cm_id>', methods=['PUT'])
@login_required
def update_committee(cm_id):
    m = CommitteeMember.query.get_or_404(cm_id)
    d = request.get_json()
    m.full_name = d.get('full_name', m.full_name)
    m.position = d.get('position', m.position)
    m.position_hi = d.get('position_hi', m.position_hi)
    m.position_gu = d.get('position_gu', m.position_gu)
    m.mobile = d.get('mobile', m.mobile)
    m.email = d.get('email', m.email)
    m.display_order = int(d.get('display_order', m.display_order))
    m.is_active = d.get('is_active', m.is_active)
    _audit('committee_member_updated', record_id=cm_id)
    db.session.commit()
    return jsonify({'success': True}), 200


@bp.route('/committee/<int:cm_id>/toggle', methods=['POST'])
@login_required
def toggle_committee(cm_id):
    m = CommitteeMember.query.get_or_404(cm_id)
    m.is_active = not m.is_active
    db.session.commit()
    return jsonify({'success': True, 'is_active': m.is_active}), 200


def _cm(m):
    return {
        'id': m.id, 'full_name': m.full_name, 'position': m.position,
        'position_hi': m.position_hi, 'position_gu': m.position_gu,
        'mobile': m.mobile, 'email': m.email,
        'display_order': m.display_order, 'is_active': m.is_active,
        'photo_path': m.photo_path,
    }


def _audit(action, record_id=None, new_value=None):
    db.session.add(AuditLog(
        admin_id=current_user.id, action_type=action,
        record_id=record_id, new_value=new_value,
        ip_address=request.remote_addr,
    ))
