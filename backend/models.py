"""
Database models for Samaj Society Management System
"""
from flask_sqlalchemy import SQLAlchemy
from flask_login import UserMixin
from datetime import datetime
from sqlalchemy import Index

db = SQLAlchemy()


class AdminUser(UserMixin, db.Model):
    """Admin users table"""
    __tablename__ = 'admin_users'
    
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(50), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    full_name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(100))
    mobile = db.Column(db.String(15))
    role = db.Column(db.Enum('super_admin', 'admin', 'accountant'), default='admin')
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    last_login = db.Column(db.DateTime)
    
    def __repr__(self):
        return f'<AdminUser {self.username}>'


class SocietySettings(db.Model):
    """Society settings and configuration"""
    __tablename__ = 'society_settings'
    
    id = db.Column(db.Integer, primary_key=True)
    society_name = db.Column(db.String(200), nullable=False)
    society_name_hi = db.Column(db.String(200))
    society_name_gu = db.Column(db.String(200))
    logo_path = db.Column(db.String(255))
    monthly_amount = db.Column(db.Numeric(10, 2), default=1000.00)
    collection_due_date = db.Column(db.Integer, default=10)
    reminder_date = db.Column(db.Integer, default=9)
    address = db.Column(db.Text)
    contact_number = db.Column(db.String(15))
    email = db.Column(db.String(100))
    whatsapp_business_id = db.Column(db.String(100))
    whatsapp_access_token = db.Column(db.String(500))
    whatsapp_phone_number_id = db.Column(db.String(100))
    timezone = db.Column(db.String(50), default='Asia/Kolkata')
    language_default = db.Column(db.Enum('en', 'hi', 'gu'), default='hi')
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class Member(db.Model):
    """Society members table"""
    __tablename__ = 'members'
    
    id = db.Column(db.Integer, primary_key=True)
    member_id = db.Column(db.String(20), unique=True, nullable=False)
    full_name = db.Column(db.String(100), nullable=False)
    mobile = db.Column(db.String(15), nullable=False)
    whatsapp_number = db.Column(db.String(15))
    address = db.Column(db.Text)
    city = db.Column(db.String(100))
    state = db.Column(db.String(100), default='Gujarat')
    pincode = db.Column(db.String(10))
    aadhar_number = db.Column(db.String(12))
    joining_date = db.Column(db.Date, nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    deactivation_date = db.Column(db.Date)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    created_by = db.Column(db.Integer, db.ForeignKey('admin_users.id'))
    
    # Relationships
    collections = db.relationship('MonthlyCollection', backref='member', lazy='dynamic', cascade='all, delete-orphan')
    loans = db.relationship('LoanTransaction', backref='member', lazy='dynamic', cascade='all, delete-orphan')
    fines = db.relationship('FineRecord', backref='member', lazy='dynamic', cascade='all, delete-orphan')
    whatsapp_logs = db.relationship('WhatsAppLog', backref='member', lazy='dynamic', cascade='all, delete-orphan')
    loan_contributions = db.relationship(
        'LoanContributor',
        foreign_keys='LoanContributor.lender_member_id',
        back_populates='lender',
        cascade='all, delete-orphan',
    )
    
    def __repr__(self):
        return f'<Member {self.member_id} - {self.full_name}>'


class MonthlyCollection(db.Model):
    """Monthly collection records"""
    __tablename__ = 'monthly_collections'
    
    id = db.Column(db.Integer, primary_key=True)
    member_id = db.Column(db.Integer, db.ForeignKey('members.id', ondelete='CASCADE'), nullable=False)
    collection_month = db.Column(db.Integer, nullable=False)
    collection_year = db.Column(db.Integer, nullable=False)
    monthly_amount = db.Column(db.Numeric(10, 2), nullable=False, default=1000.00)
    fine_amount = db.Column(db.Numeric(10, 2), default=0.00)
    loan_repayment = db.Column(db.Numeric(10, 2), default=0.00)
    cash_received = db.Column(db.Numeric(10, 2), default=0.00)
    payment_status = db.Column(db.Enum('pending', 'partial', 'paid'), default='pending')
    payment_date = db.Column(db.Date)
    payment_mode = db.Column(db.String(20), default='CASH')
    remarks = db.Column(db.Text)
    reminder_sent = db.Column(db.Boolean, default=False)
    reminder_sent_date = db.Column(db.DateTime)
    confirmation_sent = db.Column(db.Boolean, default=False)
    confirmation_sent_date = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    recorded_by = db.Column(db.Integer, db.ForeignKey('admin_users.id'))
    
    # Composite unique constraint
    __table_args__ = (
        db.UniqueConstraint('member_id', 'collection_month', 'collection_year', name='unique_member_month'),
        Index('idx_member_month_year', 'member_id', 'collection_month', 'collection_year'),
    )
    
    @property
    def total_amount(self):
        """Calculate total amount dynamically"""
        return float(self.monthly_amount) + float(self.fine_amount) + float(self.loan_repayment)
    
    def __repr__(self):
        return f'<Collection {self.collection_month}/{self.collection_year} - Member {self.member_id}>'


class LoanTransaction(db.Model):
    """Loan transactions table"""
    __tablename__ = 'loan_transactions'
    
    id = db.Column(db.Integer, primary_key=True)
    member_id = db.Column(db.Integer, db.ForeignKey('members.id', ondelete='CASCADE'), nullable=False)
    transaction_type = db.Column(db.Enum('loan_given', 'loan_repayment'), nullable=False)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    transaction_date = db.Column(db.Date, nullable=False)
    collection_month = db.Column(db.Integer)
    collection_year = db.Column(db.Integer)
    description = db.Column(db.Text)
    payment_mode = db.Column(db.String(20), default='CASH')
    receipt_number = db.Column(db.String(50))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    recorded_by = db.Column(db.Integer, db.ForeignKey('admin_users.id'))
    contributors = db.relationship(
        'LoanContributor',
        back_populates='loan_transaction',
        cascade='all, delete-orphan',
    )
    
    def __repr__(self):
        return f'<LoanTransaction {self.transaction_type} - ₹{self.amount}>'


class LoanContributor(db.Model):
    """Society members who contribute to a borrower's loan."""
    __tablename__ = 'loan_contributors'

    id = db.Column(db.Integer, primary_key=True)
    loan_transaction_id = db.Column(
        db.Integer,
        db.ForeignKey('loan_transactions.id', ondelete='CASCADE'),
        nullable=False,
    )
    lender_member_id = db.Column(
        db.Integer,
        db.ForeignKey('members.id', ondelete='CASCADE'),
        nullable=False,
    )
    loan_transaction = db.relationship(
        'LoanTransaction',
        back_populates='contributors',
    )
    lender = db.relationship(
        'Member',
        foreign_keys=[lender_member_id],
        back_populates='loan_contributions',
    )

    __table_args__ = (
        db.UniqueConstraint(
            'loan_transaction_id',
            'lender_member_id',
            name='unique_loan_contributor',
        ),
    )


class FineRecord(db.Model):
    """Fine records table"""
    __tablename__ = 'fine_records'
    
    id = db.Column(db.Integer, primary_key=True)
    member_id = db.Column(db.Integer, db.ForeignKey('members.id', ondelete='CASCADE'), nullable=False)
    fine_amount = db.Column(db.Numeric(10, 2), nullable=False)
    fine_month = db.Column(db.Integer, nullable=False)
    fine_year = db.Column(db.Integer, nullable=False)
    reason = db.Column(db.String(255), nullable=False)
    applied_date = db.Column(db.Date, nullable=False)
    is_paid = db.Column(db.Boolean, default=False)
    payment_date = db.Column(db.Date)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    recorded_by = db.Column(db.Integer, db.ForeignKey('admin_users.id'))
    
    def __repr__(self):
        return f'<Fine {self.fine_month}/{self.fine_year} - ₹{self.fine_amount}>'


class WhatsAppLog(db.Model):
    """WhatsApp notification logs"""
    __tablename__ = 'whatsapp_logs'
    
    id = db.Column(db.Integer, primary_key=True)
    member_id = db.Column(db.Integer, db.ForeignKey('members.id', ondelete='CASCADE'), nullable=False)
    message_type = db.Column(db.Enum('reminder', 'confirmation', 'general'), nullable=False)
    message_content = db.Column(db.Text, nullable=False)
    whatsapp_number = db.Column(db.String(15), nullable=False)
    collection_month = db.Column(db.Integer)
    collection_year = db.Column(db.Integer)
    status = db.Column(db.Enum('sent', 'failed', 'pending'), default='pending')
    whatsapp_message_id = db.Column(db.String(100))
    error_message = db.Column(db.Text)
    sent_at = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    retry_count = db.Column(db.Integer, default=0)
    
    def __repr__(self):
        return f'<WhatsAppLog {self.message_type} - {self.status}>'


class AuditLog(db.Model):
    """Audit logs for tracking admin actions"""
    __tablename__ = 'audit_logs'
    
    id = db.Column(db.Integer, primary_key=True)
    admin_id = db.Column(db.Integer, db.ForeignKey('admin_users.id'), nullable=False)
    action_type = db.Column(db.String(50), nullable=False)
    table_name = db.Column(db.String(50))
    record_id = db.Column(db.Integer)
    old_value = db.Column(db.Text)
    new_value = db.Column(db.Text)
    ip_address = db.Column(db.String(45))
    user_agent = db.Column(db.String(255))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def __repr__(self):
        return f'<AuditLog {self.action_type} by Admin {self.admin_id}>'


class CommitteeMember(db.Model):
    """Committee members for homepage display"""
    __tablename__ = 'committee_members'
    
    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(100), nullable=False)
    position = db.Column(db.String(100), nullable=False)
    position_hi = db.Column(db.String(100))
    position_gu = db.Column(db.String(100))
    photo_path = db.Column(db.String(255))
    mobile = db.Column(db.String(15))
    email = db.Column(db.String(100))
    display_order = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def __repr__(self):
        return f'<CommitteeMember {self.full_name} - {self.position}>'


class Announcement(db.Model):
    """Announcements for homepage"""
    __tablename__ = 'announcements'
    
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    title_hi = db.Column(db.String(200))
    title_gu = db.Column(db.String(200))
    content = db.Column(db.Text, nullable=False)
    content_hi = db.Column(db.Text)
    content_gu = db.Column(db.Text)
    announcement_date = db.Column(db.Date, nullable=False)
    expiry_date = db.Column(db.Date)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    created_by = db.Column(db.Integer, db.ForeignKey('admin_users.id'))
    
    def __repr__(self):
        return f'<Announcement {self.title}>'


class Event(db.Model):
    """Events for homepage"""
    __tablename__ = 'events'
    
    id = db.Column(db.Integer, primary_key=True)
    event_name = db.Column(db.String(200), nullable=False)
    event_name_hi = db.Column(db.String(200))
    event_name_gu = db.Column(db.String(200))
    description = db.Column(db.Text)
    description_hi = db.Column(db.Text)
    description_gu = db.Column(db.Text)
    event_date = db.Column(db.Date, nullable=False)
    event_time = db.Column(db.Time)
    venue = db.Column(db.String(255))
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    created_by = db.Column(db.Integer, db.ForeignKey('admin_users.id'))
    
    def __repr__(self):
        return f'<Event {self.event_name} on {self.event_date}>'
