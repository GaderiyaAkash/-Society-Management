"""
Helper utilities
"""
import bcrypt
from datetime import datetime
import pytz

IST = pytz.timezone('Asia/Kolkata')


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()


def check_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())


def now_ist() -> datetime:
    return datetime.now(IST)


def format_inr(amount: float) -> str:
    return f"₹{amount:,.2f}"


MONTH_NAMES_EN = ['January','February','March','April','May','June',
                  'July','August','September','October','November','December']
MONTH_NAMES_HI = ['जनवरी','फरवरी','मार्च','अप्रैल','मई','जून',
                  'जुलाई','अगस्त','सितंबर','अक्टूबर','नवंबर','दिसंबर']
MONTH_NAMES_GU = ['જાન્યુઆરી','ફેબ્રુઆરી','માર્ચ','એપ્રિલ','મે','જૂન',
                  'જુલાઈ','ઓગસ્ટ','સપ્ટેમ્બર','ઓક્ટોબર','નવેમ્બર','ડિસેમ્બર']


def month_name(month: int, lang: str = 'en') -> str:
    idx = max(0, min(11, month - 1))
    return {'hi': MONTH_NAMES_HI, 'gu': MONTH_NAMES_GU}.get(lang, MONTH_NAMES_EN)[idx]
