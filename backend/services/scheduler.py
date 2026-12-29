"""Automatic monthly collection scheduler service."""
import logging
from datetime import datetime
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.cron import CronTrigger
import pytz

logger = logging.getLogger(__name__)


class MonthlyCollectionScheduler:
    """Scheduler for automatic monthly collection management"""
    
    def __init__(self, app, db):
        self.app = app
        self.db = db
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
                        payment_mode='CASH'
                    )
                    
                    self.db.session.add(collection)
                    created_count += 1
                    logger.info(f"Created collection record for member {member.member_id}")
                
                self.db.session.commit()
                
                logger.info(f"Monthly collection creation completed. Created: {created_count}, Skipped: {skipped_count}")
                
            except Exception as e:
                self.db.session.rollback()
                logger.error(f"Error creating monthly collections: {str(e)}", exc_info=True)
    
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
