"""
Database initialisation script.
Run once: python init_db.py
Creates all tables and inserts the default admin user and society settings.
"""
import os
import sys
import bcrypt
from dotenv import load_dotenv

load_dotenv()

from app import create_app
from models import db, AdminUser, SocietySettings

app = create_app('development')

with app.app_context():
    print("Creating database tables...")
    db.create_all()
    print("Tables created.")

    # Default admin user
    if not AdminUser.query.filter_by(username='admin').first():
        pw_hash = bcrypt.hashpw(b'admin123', bcrypt.gensalt()).decode()
        admin = AdminUser(
            username='admin',
            password_hash=pw_hash,
            full_name='Super Admin',
            role='super_admin',
            is_active=True,
        )
        db.session.add(admin)
        print("Default admin user created  (username: admin  password: admin123)")

    # Default society settings
    if not SocietySettings.query.first():
        settings = SocietySettings(
            society_name='Samaj Society',
            society_name_hi='समाज सोसाइटी',
            society_name_gu='સમાજ સોસાયટી',
            monthly_amount=1000.00,
            collection_due_date=10,
            reminder_date=9,
            timezone='Asia/Kolkata',
            language_default='hi',
        )
        db.session.add(settings)
        print("Default society settings created.")

    db.session.commit()
    print("\n✅ Database initialisation complete!")
    print("⚠️  IMPORTANT: Change the admin password after first login!")
