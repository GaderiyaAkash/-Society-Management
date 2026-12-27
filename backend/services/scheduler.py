"""
Automatic Monthly Collection Scheduler Service
Runs on the 9th of every month to create collection records and send reminders
"""
import logging
from datetime import datetime, date
from dateutil.relativedelta import relativedelta
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
import pytz

logger = logging.getLogger(__name__)


class MonthlyCollectionScheduler:
    """Scheduler for automatic monthly collection management"""
    
    def __init__(self, app, db, whatsapp_service):
        self.app = app
        self.db = db
        self.whatsapp_service = whatsapp_service
        self.scheduler = BackgroundScheduler(timezone=pytz.timezone('Asia/Kolkata'))
        self.is_running = False
    
    def start(self):
        """Start the scheduler"""
        if self.is_running:
            logger.warning("Scheduler is already running")
            return
        
        # Schedule monthly collection creation on 9th of every month at 9 AM IST
        self.scheduler.add_job(
            func=self.create_monthly_collections,
            trigger=CronTrigger(
                day=9,
                hour=9,
                minute=0,
                timezone='Asia/Kolkata'
            ),
            id='monthly_collection_creation',
            name='Create Monthly Collections',
            replace_existing=True
        )
        
        # Schedule WhatsApp reminders on 9th of every month at 10 AM IST
        self.scheduler.add_job(
            func=self.send_monthly_reminders,
            trigger=CronTrigger(
                day=9,
                hour=10,
                minute=0,
                timezone='Asia/Kolkata'
            ),
            id='monthly_reminder_sending',
            name='Send Monthly WhatsApp Reminders',
            replace_existing=True
        )
        
        self.scheduler.start()
        self.is_running = True
        logger.info("Monthly collection scheduler started successfully")
    
    def stop(self):
        """Stop the scheduler"""
        if self.scheduler.running:
            self.scheduler.shutdown()
            self.is_running = False
            logger.info("Monthly collection scheduler stopped")
    
    def create_monthly_collections(self):
        """
        Create monthly collection records for all active members
        Runs automatically on the 9th of every month
        """
        with self.app.app_context():
            try:
                from models import Member, MonthlyCollection, SocietySettings
                
                # Get current month and year
                now = datetime.now(pytz.timezone('Asia/Kolkata'))
                current_month = now.month
                current_year = now.year
                
                logger.info(f"Starting monthly collection creation for {current_month}/{current_year}")
                
                # Get society settings for monthly amount
                settings = SocietySettings.query.first()
                if not settings:
                    logger.error("Society settings not found")
                    return
                
                monthly_amount = float(settings.monthly_amount)
                
                # Get all active members
                active_members = Member.query.filter_by(is_active=True).all()
                
                created_count = 0
                skipped_count = 0
                
                for member in active_members:
                    # Check if collection record already exists
                    existing = MonthlyCollection.query.filter_by(
                        member_id=member.id,
                        collection_month=current_month,
                        collection_year=current_year
                    ).first()
                    
                    if existing:
                        logger.info(f"Collection already exists for member {member.member_id} for {current_month}/{current_year}")
                        skipped_count += 1
                        continue
                    
                    # Create new collection record
                    collection = MonthlyCollection(
                        member_id=member.id,
                        collection_month=current_month,
                        collection_year=current_year,
                        monthly_amount=monthly_amount,
                        fine_amount=0.00,
                        loan_repayment=0.00,
                        cash_received=0.00,
                        payment_status='pending',
                        payment_mode='CASH',
                        reminder_sent=False,
                        confirmation_sent=False
                    )
                    
                    self.db.session.add(collection)
                    created_count += 1
                    logger.info(f"Created collection record for member {member.member_id}")
                
                self.db.session.commit()
                
                logger.info(f"Monthly collection creation completed. Created: {created_count}, Skipped: {skipped_count}")
                
            except Exception as e:
                self.db.session.rollback()
                logger.error(f"Error creating monthly collections: {str(e)}", exc_info=True)
    
    def send_monthly_reminders(self):
        """
        Send WhatsApp reminders to all members with pending payments
        Runs automatically on the 9th of every month
        """
        with self.app.app_context():
            try:
                from models import Member, MonthlyCollection, WhatsAppLog, SocietySettings
                from services.whatsapp_service import get_month_name_hindi, get_month_name_english, get_month_name_gujarati
                
                now = datetime.now(pytz.timezone('Asia/Kolkata'))
                current_month = now.month
                current_year = now.year
                
                logger.info(f"Starting monthly reminder sending for {current_month}/{current_year}")
                
                # Get society settings
                settings = SocietySettings.query.first()
                if not settings:
                    logger.error("Society settings not found")
                    return
                
                # Check if WhatsApp is configured
                if not settings.whatsapp_access_token or not settings.whatsapp_phone_number_id:
                    logger.warning("WhatsApp not configured. Skipping reminder sending.")
                    return
                
                # Initialize WhatsApp service
                from services.whatsapp_service import WhatsAppService
                wa_service = WhatsAppService(
                    settings.whatsapp_access_token,
                    settings.whatsapp_phone_number_id
                )
                
                # Get all pending collections for current month
                pending_collections = MonthlyCollection.query.filter_by(
                    collection_month=current_month,
                    collection_year=current_year,
                    payment_status='pending',
                    reminder_sent=False
                ).join(Member).filter(Member.is_active == True).all()
                
                sent_count = 0
                failed_count = 0
                
                for collection in pending_collections:
                    member = collection.member
                    
                    # Get WhatsApp number
                    whatsapp_number = member.whatsapp_number or member.mobile
                    
                    if not whatsapp_number or not wa_service.validate_phone_number(whatsapp_number):
                        logger.warning(f"Invalid WhatsApp number for member {member.member_id}")
                        failed_count += 1
                        continue
                    
                    # Get month name in preferred language
                    language = settings.language_default
                    if language == 'hi':
                        month_name = get_month_name_hindi(current_month)
                    elif language == 'gu':
                        month_name = get_month_name_gujarati(current_month)
                    else:
                        month_name = get_month_name_english(current_month)
                    
                    # Generate reminder message
                    message = wa_service.get_monthly_reminder_message(
                        member.full_name,
                        month_name,
                        current_year,
                        float(collection.monthly_amount),
                        language
                    )
                    
                    # Send WhatsApp message
                    success, message_id, error = wa_service.send_text_message(whatsapp_number, message)
                    
                    # Log the message
                    log = WhatsAppLog(
                        member_id=member.id,
                        message_type='reminder',
                        message_content=message,
                        whatsapp_number=whatsapp_number,
                        collection_month=current_month,
                        collection_year=current_year,
                        status='sent' if success else 'failed',
                        whatsapp_message_id=message_id,
                        error_message=error,
                        sent_at=datetime.now() if success else None
                    )
                    self.db.session.add(log)
                    
                    # Update collection record
                    if success:
                        collection.reminder_sent = True
                        collection.reminder_sent_date = datetime.now()
                        sent_count += 1
                        logger.info(f"Reminder sent to member {member.member_id}")
                    else:
                        failed_count += 1
                        logger.error(f"Failed to send reminder to member {member.member_id}: {error}")
                
                self.db.session.commit()
                
                logger.info(f"Monthly reminder sending completed. Sent: {sent_count}, Failed: {failed_count}")
                
            except Exception as e:
                self.db.session.rollback()
                logger.error(f"Error sending monthly reminders: {str(e)}", exc_info=True)
    
    def manual_trigger_collection_creation(self, month: int = None, year: int = None):
        """
        Manually trigger collection creation for a specific month
        Used for testing or catching up missed months
        """
        with self.app.app_context():
            try:
                from models import Member, MonthlyCollection, SocietySettings
                
                if month is None or year is None:
                    now = datetime.now(pytz.timezone('Asia/Kolkata'))
                    month = now.month
                    year = now.year
                
                logger.info(f"Manual trigger: Creating collections for {month}/{year}")
                
                settings = SocietySettings.query.first()
                if not settings:
                    return {'success': False, 'message': 'Society settings not found'}
                
                monthly_amount = float(settings.monthly_amount)
                active_members = Member.query.filter_by(is_active=True).all()
                
                created_count = 0
                skipped_count = 0
                
                for member in active_members:
                    existing = MonthlyCollection.query.filter_by(
                        member_id=member.id,
                        collection_month=month,
                        collection_year=year
                    ).first()
                    
                    if existing:
                        skipped_count += 1
                        continue
                    
                    collection = MonthlyCollection(
                        member_id=member.id,
                        collection_month=month,
                        collection_year=year,
                        monthly_amount=monthly_amount,
                        fine_amount=0.00,
                        loan_repayment=0.00,
                        cash_received=0.00,
                        payment_status='pending',
                        payment_mode='CASH'
                    )
                    
                    self.db.session.add(collection)
                    created_count += 1
                
                self.db.session.commit()
                
                return {
                    'success': True,
                    'message': f'Created {created_count} collections, skipped {skipped_count}',
                    'created': created_count,
                    'skipped': skipped_count
                }
                
            except Exception as e:
                self.db.session.rollback()
                logger.error(f"Error in manual collection creation: {str(e)}")
                return {'success': False, 'message': str(e)}
