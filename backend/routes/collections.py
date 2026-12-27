"""
Monthly Collection Management Routes
MOST IMPORTANT MODULE - Handles the monthly collection register
"""
from flask import Blueprint, request, jsonify, current_app
from flask_login import login_required, current_user
from models import db, MonthlyCollection, Member, LoanTransaction, WhatsAppLog, AuditLog, SocietySettings
from datetime import datetime, date
from sqlalchemy import and_
import logging

logger = logging.getLogger(__name__)

bp = Blueprint('collections', __name__, url_prefix='/api/collections')


@bp.route('/monthly/<int:month>/<int:year>', methods=['GET'])
@login_required
def get_monthly_register(month, year):
    """
    Get complete monthly collection register
    Returns all columns: Sr.No, Name, Monthly Amount, Fine, Loan Taken, Loan Submit, 
    Remaining Loan, Total Amount, Cash Received, Payment Status, Payment Date
    """
    try:
        # Get all collections for the month
        collections = db.session.query(
            MonthlyCollection, Member
        ).join(
            Member, MonthlyCollection.member_id == Member.id
        ).filter(
            and_(
                MonthlyCollection.collection_month == month,
                MonthlyCollection.collection_year == year
            )
        ).order_by(Member.full_name).all()
        
        # Build register data
        register = []
        for idx, (collection, member) in enumerate(collections, 1):
            # Calculate remaining loan for this member
            loan_balance = current_app.calculation_service.calculate_member_loan_balance(member.id)
            
            register.append({
                'sr_no': idx,
                'collection_id': collection.id,
                'member_id': member.id,
                'member_code': member.member_id,
                'member_name': member.full_name,
                'mobile': member.mobile,
                'monthly_amount': float(collection.monthly_amount),
                'fine_amount': float(collection.fine_amount),
                'loan_repayment': float(collection.loan_repayment),
                'remaining_loan': loan_balance['remaining_loan'],
                'total_amount': collection.total_amount,
                'cash_received': float(collection.cash_received),
                'payment_status': collection.payment_status,
                'payment_date': collection.payment_date.isoformat() if collection.payment_date else None,
                'payment_mode': collection.payment_mode,
                'remarks': collection.remarks,
                'reminder_sent': collection.reminder_sent,
                'confirmation_sent': collection.confirmation_sent
            })
        
        # Calculate summary
        summary = current_app.calculation_service.calculate_monthly_summary(month, year)
        
        return jsonify({
            'success': True,
            'month': month,
            'year': year,
            'register': register,
            'summary': summary
        }), 200
        
    except Exception as e:
        logger.error(f"Error fetching monthly register: {str(e)}")
        return jsonify({'error': 'Failed to fetch monthly register'}), 500


@bp.route('/record-payment', methods=['POST'])
@login_required
def record_payment():
    """
    Record cash payment received from member
    Automatically updates payment status and sends WhatsApp confirmation
    """
    try:
        data = request.get_json()
        collection_id = data.get('collection_id')
        cash_received = float(data.get('cash_received', 0))
        payment_date = data.get('payment_date')
        remarks = data.get('remarks', '')
        
        if not collection_id:
            return jsonify({'error': 'Collection ID is required'}), 400
        
        if cash_received < 0:
            return jsonify({'error': 'Invalid payment amount'}), 400
        
        # Get collection record
        collection = MonthlyCollection.query.get(collection_id)
        if not collection:
            return jsonify({'error': 'Collection record not found'}), 404
        
        # Get member
        member = Member.query.get(collection.member_id)
        if not member:
            return jsonify({'error': 'Member not found'}), 404
        
        # Update collection record
        old_cash_received = float(collection.cash_received)
        collection.cash_received = cash_received
        collection.payment_date = datetime.strptime(payment_date, '%Y-%m-%d').date() if payment_date else date.today()
        collection.remarks = remarks
        collection.recorded_by = current_user.id
        
        # Update payment status
        total_amount = collection.total_amount
        if cash_received >= total_amount:
            collection.payment_status = 'paid'
        elif cash_received > 0:
            collection.payment_status = 'partial'
        else:
            collection.payment_status = 'pending'
        
        # Create audit log
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='payment_recorded',
            table_name='monthly_collections',
            record_id=collection_id,
            old_value=f'Cash: {old_cash_received}',
            new_value=f'Cash: {cash_received}',
            ip_address=request.remote_addr
        )
        db.session.add(audit)
        
        db.session.commit()
        
        # Send WhatsApp confirmation if cash was received
        if cash_received > old_cash_received and current_app.whatsapp_service:
            send_payment_confirmation_whatsapp(collection, member)
        
        logger.info(f"Payment recorded for member {member.member_id}: ₹{cash_received}")
        
        return jsonify({
            'success': True,
            'message': 'Payment recorded successfully',
            'payment_status': collection.payment_status,
            'confirmation_sent': collection.confirmation_sent
        }), 200
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error recording payment: {str(e)}")
        return jsonify({'error': 'Failed to record payment'}), 500


@bp.route('/add-fine', methods=['POST'])
@login_required
def add_fine():
    """
    Add fine amount to a member's monthly collection
    """
    try:
        data = request.get_json()
        collection_id = data.get('collection_id')
        fine_amount = float(data.get('fine_amount', 0))
        
        if not collection_id:
            return jsonify({'error': 'Collection ID is required'}), 400
        
        if fine_amount < 0:
            return jsonify({'error': 'Invalid fine amount'}), 400
        
        # Get collection record
        collection = MonthlyCollection.query.get(collection_id)
        if not collection:
            return jsonify({'error': 'Collection record not found'}), 404
        
        # Update fine amount
        old_fine = float(collection.fine_amount)
        collection.fine_amount = fine_amount
        
        # Recalculate payment status
        current_app.calculation_service.update_collection_payment_status(collection_id)
        
        # Create audit log
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='fine_added',
            table_name='monthly_collections',
            record_id=collection_id,
            old_value=f'Fine: {old_fine}',
            new_value=f'Fine: {fine_amount}',
            ip_address=request.remote_addr
        )
        db.session.add(audit)
        
        db.session.commit()
        
        logger.info(f"Fine added to collection {collection_id}: ₹{fine_amount}")
        
        return jsonify({
            'success': True,
            'message': 'Fine added successfully',
            'total_amount': collection.total_amount
        }), 200
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error adding fine: {str(e)}")
        return jsonify({'error': 'Failed to add fine'}), 500


@bp.route('/add-loan-repayment', methods=['POST'])
@login_required
def add_loan_repayment():
    """
    Add loan repayment to a member's monthly collection
    """
    try:
        data = request.get_json()
        collection_id = data.get('collection_id')
        repayment_amount = float(data.get('repayment_amount', 0))
        
        if not collection_id:
            return jsonify({'error': 'Collection ID is required'}), 400
        
        if repayment_amount < 0:
            return jsonify({'error': 'Invalid repayment amount'}), 400
        
        # Get collection record
        collection = MonthlyCollection.query.get(collection_id)
        if not collection:
            return jsonify({'error': 'Collection record not found'}), 404
        
        # Update loan repayment
        old_repayment = float(collection.loan_repayment)
        collection.loan_repayment = repayment_amount
        
        # Recalculate payment status
        current_app.calculation_service.update_collection_payment_status(collection_id)
        
        # Create loan transaction record
        loan_transaction = LoanTransaction(
            member_id=collection.member_id,
            transaction_type='loan_repayment',
            amount=repayment_amount,
            transaction_date=date.today(),
            collection_month=collection.collection_month,
            collection_year=collection.collection_year,
            description=f'Loan repayment for {collection.collection_month}/{collection.collection_year}',
            payment_mode='CASH',
            recorded_by=current_user.id
        )
        db.session.add(loan_transaction)
        
        # Create audit log
        audit = AuditLog(
            admin_id=current_user.id,
            action_type='loan_repayment_added',
            table_name='monthly_collections',
            record_id=collection_id,
            old_value=f'Repayment: {old_repayment}',
            new_value=f'Repayment: {repayment_amount}',
            ip_address=request.remote_addr
        )
        db.session.add(audit)
        
        db.session.commit()
        
        logger.info(f"Loan repayment added to collection {collection_id}: ₹{repayment_amount}")
        
        return jsonify({
            'success': True,
            'message': 'Loan repayment added successfully',
            'total_amount': collection.total_amount
        }), 200
        
    except Exception as e:
        db.session.rollback()
        logger.error(f"Error adding loan repayment: {str(e)}")
        return jsonify({'error': 'Failed to add loan repayment'}), 500


@bp.route('/create-month', methods=['POST'])
@login_required
def create_month_collections():
    """
    Manually create collection records for a specific month
    Used for catching up or creating future months
    """
    try:
        data = request.get_json()
        month = int(data.get('month'))
        year = int(data.get('year'))
        
        if month < 1 or month > 12:
            return jsonify({'error': 'Invalid month'}), 400
        
        if year < 2020 or year > 2100:
            return jsonify({'error': 'Invalid year'}), 400
        
        # Trigger manual collection creation
        result = current_app.scheduler.manual_trigger_collection_creation(month, year)
        
        if result['success']:
            # Create audit log
            audit = AuditLog(
                admin_id=current_user.id,
                action_type='manual_collection_creation',
                old_value=f'Month: {month}/{year}',
                new_value=f'Created: {result["created"]}, Skipped: {result["skipped"]}',
                ip_address=request.remote_addr
            )
            db.session.add(audit)
            db.session.commit()
            
            return jsonify(result), 200
        else:
            return jsonify(result), 500
        
    except Exception as e:
        logger.error(f"Error creating month collections: {str(e)}")
        return jsonify({'error': 'Failed to create collections'}), 500


def send_payment_confirmation_whatsapp(collection, member):
    """
    Send WhatsApp payment confirmation message
    Called automatically after payment is recorded
    """
    try:
        if not current_app.whatsapp_service:
            logger.warning("WhatsApp service not configured")
            return
        
        # Get society settings for language
        settings = SocietySettings.query.first()
        language = settings.language_default if settings else 'hi'
        
        # Get month name
        from services.whatsapp_service import get_month_name_hindi, get_month_name_english, get_month_name_gujarati
        
        if language == 'hi':
            month_name = get_month_name_hindi(collection.collection_month)
        elif language == 'gu':
            month_name = get_month_name_gujarati(collection.collection_month)
        else:
            month_name = get_month_name_english(collection.collection_month)
        
        # Format payment date
        payment_date = collection.payment_date.strftime('%d-%m-%Y') if collection.payment_date else datetime.now().strftime('%d-%m-%Y')
        
        # Generate message
        message = current_app.whatsapp_service.get_payment_confirmation_message(
            member.full_name,
            float(collection.cash_received),
            f'{month_name} {collection.collection_year}',
            payment_date,
            language
        )
        
        # Get WhatsApp number
        whatsapp_number = member.whatsapp_number or member.mobile
        
        # Send message
        success, message_id, error = current_app.whatsapp_service.send_text_message(whatsapp_number, message)
        
        # Log the message
        log = WhatsAppLog(
            member_id=member.id,
            message_type='confirmation',
            message_content=message,
            whatsapp_number=whatsapp_number,
            collection_month=collection.collection_month,
            collection_year=collection.collection_year,
            status='sent' if success else 'failed',
            whatsapp_message_id=message_id,
            error_message=error,
            sent_at=datetime.now() if success else None
        )
        db.session.add(log)
        
        # Update collection
        if success:
            collection.confirmation_sent = True
            collection.confirmation_sent_date = datetime.now()
        
        db.session.commit()
        
        logger.info(f"Payment confirmation {'sent' if success else 'failed'} to member {member.member_id}")
        
    except Exception as e:
        logger.error(f"Error sending payment confirmation: {str(e)}")
