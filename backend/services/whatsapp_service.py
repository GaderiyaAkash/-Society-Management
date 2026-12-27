"""
WhatsApp Business Cloud API Integration Service
"""
import requests
import logging
from datetime import datetime
from typing import Dict, Optional, Tuple

logger = logging.getLogger(__name__)


class WhatsAppService:
    """Service for sending WhatsApp messages via Meta Business Cloud API"""
    
    def __init__(self, access_token: str, phone_number_id: str, api_version: str = 'v18.0'):
        self.access_token = access_token
        self.phone_number_id = phone_number_id
        self.api_url = f'https://graph.facebook.com/{api_version}/{phone_number_id}/messages'
        self.headers = {
            'Authorization': f'Bearer {access_token}',
            'Content-Type': 'application/json'
        }
    
    def send_text_message(self, to_number: str, message: str) -> Tuple[bool, Optional[str], Optional[str]]:
        """
        Send a text message via WhatsApp
        
        Args:
            to_number: Recipient WhatsApp number with country code (e.g., 919876543210)
            message: Message text to send
            
        Returns:
            Tuple of (success, message_id, error_message)
        """
        # Format phone number (remove + if present, ensure country code)
        formatted_number = to_number.replace('+', '').replace(' ', '').replace('-', '')
        if not formatted_number.startswith('91'):
            formatted_number = '91' + formatted_number
        
        payload = {
            'messaging_product': 'whatsapp',
            'recipient_type': 'individual',
            'to': formatted_number,
            'type': 'text',
            'text': {
                'preview_url': False,
                'body': message
            }
        }
        
        try:
            response = requests.post(
                self.api_url,
                headers=self.headers,
                json=payload,
                timeout=30
            )
            
            if response.status_code == 200:
                data = response.json()
                message_id = data.get('messages', [{}])[0].get('id')
                logger.info(f"WhatsApp message sent successfully to {formatted_number}, Message ID: {message_id}")
                return True, message_id, None
            else:
                error_msg = f"WhatsApp API error: {response.status_code} - {response.text}"
                logger.error(error_msg)
                return False, None, error_msg
                
        except requests.exceptions.RequestException as e:
            error_msg = f"Network error sending WhatsApp message: {str(e)}"
            logger.error(error_msg)
            return False, None, error_msg
        except Exception as e:
            error_msg = f"Unexpected error sending WhatsApp message: {str(e)}"
            logger.error(error_msg)
            return False, None, error_msg
    
    def send_template_message(self, to_number: str, template_name: str, language_code: str = 'hi', 
                             parameters: Optional[list] = None) -> Tuple[bool, Optional[str], Optional[str]]:
        """
        Send a template message via WhatsApp
        
        Args:
            to_number: Recipient WhatsApp number
            template_name: Approved template name
            language_code: Language code (hi, en, gu)
            parameters: Template parameters
            
        Returns:
            Tuple of (success, message_id, error_message)
        """
        formatted_number = to_number.replace('+', '').replace(' ', '').replace('-', '')
        if not formatted_number.startswith('91'):
            formatted_number = '91' + formatted_number
        
        # Build template components
        components = []
        if parameters:
            components.append({
                'type': 'body',
                'parameters': [{'type': 'text', 'text': str(param)} for param in parameters]
            })
        
        payload = {
            'messaging_product': 'whatsapp',
            'recipient_type': 'individual',
            'to': formatted_number,
            'type': 'template',
            'template': {
                'name': template_name,
                'language': {
                    'code': language_code
                },
                'components': components
            }
        }
        
        try:
            response = requests.post(
                self.api_url,
                headers=self.headers,
                json=payload,
                timeout=30
            )
            
            if response.status_code == 200:
                data = response.json()
                message_id = data.get('messages', [{}])[0].get('id')
                logger.info(f"WhatsApp template message sent to {formatted_number}, Message ID: {message_id}")
                return True, message_id, None
            else:
                error_msg = f"WhatsApp API error: {response.status_code} - {response.text}"
                logger.error(error_msg)
                return False, None, error_msg
                
        except Exception as e:
            error_msg = f"Error sending WhatsApp template: {str(e)}"
            logger.error(error_msg)
            return False, None, error_msg
    
    def get_monthly_reminder_message(self, member_name: str, month: str, year: int, 
                                    amount: float, language: str = 'hi') -> str:
        """
        Generate monthly collection reminder message
        
        Args:
            member_name: Member's name
            month: Month name
            year: Year
            amount: Collection amount
            language: Language code (hi, en, gu)
            
        Returns:
            Formatted message string
        """
        messages = {
            'hi': f"""नमस्ते {member_name},

आपको सूचित किया जाता है कि {month} {year} का समाज मासिक योगदान ₹{amount:.2f} है।

कृपया 10 तारीख को अपना मासिक योगदान CASH में जमा करें।

Payment Mode: CASH ONLY

धन्यवाद।
समाज सोसाइटी""",
            
            'en': f"""Namaste {member_name},

You are informed that the society monthly contribution for {month} {year} is ₹{amount:.2f}.

Please submit your monthly contribution in CASH on the 10th.

Payment Mode: CASH ONLY

Thank you.
Samaj Society""",
            
            'gu': f"""નમસ્તે {member_name},

તમને જાણ કરવામાં આવે છે કે {month} {year} માટે સમાજ માસિક યોગદાન ₹{amount:.2f} છે।

કૃપા કરીને 10 તારીખે તમારું માસિક યોગદાન CASH માં જમા કરાવો।

Payment Mode: CASH ONLY

આભાર।
સમાજ સોસાયટી"""
        }
        
        return messages.get(language, messages['hi'])
    
    def get_payment_confirmation_message(self, member_name: str, amount: float, 
                                        month: str, payment_date: str, 
                                        language: str = 'hi') -> str:
        """
        Generate payment confirmation message
        
        Args:
            member_name: Member's name
            amount: Payment amount
            month: Month name
            payment_date: Payment date
            language: Language code
            
        Returns:
            Formatted message string
        """
        messages = {
            'hi': f"""नमस्ते {member_name},

आपका ₹{amount:.2f} cash payment समाज को receive हो गया है।

Month: {month}
Payment Date: {payment_date}
Payment Mode: CASH

धन्यवाद।
समाज सोसाइटी""",
            
            'en': f"""Namaste {member_name},

Your ₹{amount:.2f} cash payment has been received by the society.

Month: {month}
Payment Date: {payment_date}
Payment Mode: CASH

Thank you.
Samaj Society""",
            
            'gu': f"""નમસ્તે {member_name},

તમારી ₹{amount:.2f} રોકડ ચુકવણી સમાજને મળી ગઈ છે।

Month: {month}
Payment Date: {payment_date}
Payment Mode: CASH

આભાર।
સમાજ સોસાયટી"""
        }
        
        return messages.get(language, messages['hi'])
    
    @staticmethod
    def validate_phone_number(phone: str) -> bool:
        """Validate Indian phone number format"""
        cleaned = phone.replace('+', '').replace(' ', '').replace('-', '')
        
        # Check if it's a valid Indian mobile number
        if cleaned.startswith('91'):
            cleaned = cleaned[2:]
        
        # Indian mobile numbers are 10 digits starting with 6-9
        if len(cleaned) == 10 and cleaned[0] in '6789' and cleaned.isdigit():
            return True
        
        return False


def get_month_name_hindi(month: int) -> str:
    """Get Hindi month name"""
    months = {
        1: 'जनवरी', 2: 'फरवरी', 3: 'मार्च', 4: 'अप्रैल',
        5: 'मई', 6: 'जून', 7: 'जुलाई', 8: 'अगस्त',
        9: 'सितंबर', 10: 'अक्टूबर', 11: 'नवंबर', 12: 'दिसंबर'
    }
    return months.get(month, '')


def get_month_name_gujarati(month: int) -> str:
    """Get Gujarati month name"""
    months = {
        1: 'જાન્યુઆરી', 2: 'ફેબ્રુઆરી', 3: 'માર્ચ', 4: 'એપ્રિલ',
        5: 'મે', 6: 'જૂન', 7: 'જુલાઈ', 8: 'ઓગસ્ટ',
        9: 'સપ્ટેમ્બર', 10: 'ઓક્ટોબર', 11: 'નવેમ્બર', 12: 'ડિસેમ્બર'
    }
    return months.get(month, '')


def get_month_name_english(month: int) -> str:
    """Get English month name"""
    months = {
        1: 'January', 2: 'February', 3: 'March', 4: 'April',
        5: 'May', 6: 'June', 7: 'July', 8: 'August',
        9: 'September', 10: 'October', 11: 'November', 12: 'December'
    }
    return months.get(month, '')
