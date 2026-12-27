"""
Financial Calculation Service
Handles all financial calculations for the society
"""
from sqlalchemy import func
from datetime import datetime
import logging

logger = logging.getLogger(__name__)


class CalculationService:
    """Service for financial calculations"""
    
    def __init__(self, db):
        self.db = db
    
    def calculate_member_loan_balance(self, member_id: int) -> dict:
        """
        Calculate loan balance for a member
        
        Args:
            member_id: Member ID
            
        Returns:
            Dict with loan details
        """
        from models import LoanTransaction
        
        try:
            # Sum of all loans given
            loans_given = self.db.session.query(
                func.coalesce(func.sum(LoanTransaction.amount), 0)
            ).filter(
                LoanTransaction.member_id == member_id,
                LoanTransaction.transaction_type == 'loan_given'
            ).scalar()
            
            # Sum of all loan repayments
            loans_repaid = self.db.session.query(
                func.coalesce(func.sum(LoanTransaction.amount), 0)
            ).filter(
                LoanTransaction.member_id == member_id,
                LoanTransaction.transaction_type == 'loan_repayment'
            ).scalar()
            
            remaining = float(loans_given or 0) - float(loans_repaid or 0)
            
            return {
                'total_loan_taken': float(loans_given or 0),
                'total_loan_repaid': float(loans_repaid or 0),
                'remaining_loan': remaining
            }
            
        except Exception as e:
            logger.error(f"Error calculating loan balance: {str(e)}")
            return {
                'total_loan_taken': 0,
                'total_loan_repaid': 0,
                'remaining_loan': 0
            }
    
    def calculate_member_financial_summary(self, member_id: int) -> dict:
        """
        Calculate complete financial summary for a member
        
        Args:
            member_id: Member ID
            
        Returns:
            Dict with financial summary
        """
        from models import MonthlyCollection, FineRecord
        
        try:
            # Monthly collections summary
            collections = MonthlyCollection.query.filter_by(member_id=member_id).all()
            
            total_months = len(collections)
            total_monthly_amount = sum(float(c.monthly_amount) for c in collections)
            total_fine_amount = sum(float(c.fine_amount) for c in collections)
            total_loan_repayment = sum(float(c.loan_repayment) for c in collections)
            total_expected = sum(c.total_amount for c in collections)
            total_paid = sum(float(c.cash_received) for c in collections)
            total_pending = total_expected - total_paid
            
            # Loan balance
            loan_balance = self.calculate_member_loan_balance(member_id)
            
            # Fine summary
            unpaid_fines = self.db.session.query(
                func.coalesce(func.sum(FineRecord.fine_amount), 0)
            ).filter(
                FineRecord.member_id == member_id,
                FineRecord.is_paid == False
            ).scalar()
            
            return {
                'total_months': total_months,
                'total_monthly_contribution': total_monthly_amount,
                'total_fines': total_fine_amount,
                'total_loan_repayment': total_loan_repayment,
                'total_expected': total_expected,
                'total_paid': total_paid,
                'total_pending': total_pending,
                'unpaid_fines': float(unpaid_fines or 0),
                'loan_balance': loan_balance
            }
            
        except Exception as e:
            logger.error(f"Error calculating member financial summary: {str(e)}")
            return {}
    
    def calculate_society_financial_summary(self) -> dict:
        """
        Calculate overall society financial summary
        
        Returns:
            Dict with society financial data
        """
        from models import Member, MonthlyCollection, LoanTransaction, FineRecord
        
        try:
            # Active members count
            active_members = Member.query.filter_by(is_active=True).count()
            
            # Total collections
            all_collections = MonthlyCollection.query.all()
            total_expected = sum(c.total_amount for c in all_collections)
            total_collected = sum(float(c.cash_received) for c in all_collections)
            total_pending = total_expected - total_collected
            
            # Monthly amount
            total_monthly_amount = sum(float(c.monthly_amount) for c in all_collections)
            
            # Fines
            total_fine_amount = sum(float(c.fine_amount) for c in all_collections)
            
            # Loans
            total_loans_given = self.db.session.query(
                func.coalesce(func.sum(LoanTransaction.amount), 0)
            ).filter(
                LoanTransaction.transaction_type == 'loan_given'
            ).scalar()
            
            total_loans_repaid = self.db.session.query(
                func.coalesce(func.sum(LoanTransaction.amount), 0)
            ).filter(
                LoanTransaction.transaction_type == 'loan_repayment'
            ).scalar()
            
            total_loan_outstanding = float(total_loans_given or 0) - float(total_loans_repaid or 0)
            
            # Unpaid fines
            unpaid_fines = self.db.session.query(
                func.coalesce(func.sum(FineRecord.fine_amount), 0)
            ).filter(
                FineRecord.is_paid == False
            ).scalar()
            
            return {
                'active_members': active_members,
                'total_monthly_expected': total_monthly_amount,
                'total_fine_collected': total_fine_amount,
                'total_expected_collection': total_expected,
                'total_cash_collected': total_collected,
                'total_pending_collection': total_pending,
                'total_loans_given': float(total_loans_given or 0),
                'total_loans_repaid': float(total_loans_repaid or 0),
                'total_loan_outstanding': total_loan_outstanding,
                'unpaid_fines': float(unpaid_fines or 0)
            }
            
        except Exception as e:
            logger.error(f"Error calculating society financial summary: {str(e)}")
            return {}
    
    def calculate_monthly_summary(self, month: int, year: int) -> dict:
        """
        Calculate financial summary for a specific month
        
        Args:
            month: Month number (1-12)
            year: Year
            
        Returns:
            Dict with monthly summary
        """
        from models import MonthlyCollection
        
        try:
            collections = MonthlyCollection.query.filter_by(
                collection_month=month,
                collection_year=year
            ).all()
            
            if not collections:
                return {
                    'month': month,
                    'year': year,
                    'total_members': 0,
                    'total_expected': 0,
                    'total_collected': 0,
                    'total_pending': 0,
                    'paid_count': 0,
                    'pending_count': 0
                }
            
            total_members = len(collections)
            total_expected = sum(c.total_amount for c in collections)
            total_collected = sum(float(c.cash_received) for c in collections)
            total_pending = total_expected - total_collected
            
            paid_count = sum(1 for c in collections if c.payment_status == 'paid')
            pending_count = sum(1 for c in collections if c.payment_status == 'pending')
            partial_count = sum(1 for c in collections if c.payment_status == 'partial')
            
            return {
                'month': month,
                'year': year,
                'total_members': total_members,
                'total_expected': total_expected,
                'total_collected': total_collected,
                'total_pending': total_pending,
                'paid_count': paid_count,
                'pending_count': pending_count,
                'partial_count': partial_count,
                'collection_rate': (paid_count / total_members * 100) if total_members > 0 else 0
            }
            
        except Exception as e:
            logger.error(f"Error calculating monthly summary: {str(e)}")
            return {}
    
    def update_collection_payment_status(self, collection_id: int) -> bool:
        """
        Update payment status based on cash received
        
        Args:
            collection_id: Collection record ID
            
        Returns:
            Success boolean
        """
        from models import MonthlyCollection
        
        try:
            collection = MonthlyCollection.query.get(collection_id)
            if not collection:
                return False
            
            total_amount = collection.total_amount
            cash_received = float(collection.cash_received)
            
            if cash_received >= total_amount:
                collection.payment_status = 'paid'
            elif cash_received > 0:
                collection.payment_status = 'partial'
            else:
                collection.payment_status = 'pending'
            
            self.db.session.commit()
            return True
            
        except Exception as e:
            logger.error(f"Error updating payment status: {str(e)}")
            self.db.session.rollback()
            return False
