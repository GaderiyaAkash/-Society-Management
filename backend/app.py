"""
Main Flask Application for Samaj Society Management System
"""
import os
import logging
from datetime import date
import bcrypt
from sqlalchemy import MetaData
from flask import Flask, current_app, jsonify, request, send_from_directory
from flask_cors import CORS
from flask_login import LoginManager
from itsdangerous import BadSignature, URLSafeTimedSerializer
from config import config
from models import db, AdminUser, Member, MonthlyCollection, SocietySettings
from services.scheduler import MonthlyCollectionScheduler
from services.calculation_service import CalculationService

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Initialize Flask extensions
login_manager = LoginManager()


@login_manager.user_loader
def load_user(user_id):
    """Load user for Flask-Login"""
    return AdminUser.query.get(int(user_id))


@login_manager.request_loader
def load_user_from_mobile_token(request):
    """Load an admin authenticated by the mobile app's bearer token."""
    authorization = request.headers.get('Authorization', '')
    scheme, _, token = authorization.partition(' ')
    if scheme.lower() != 'bearer' or not token:
        return None

    serializer = URLSafeTimedSerializer(
        current_app.config['SECRET_KEY'],
        salt='samaj-mobile-auth'
    )
    try:
        payload = serializer.loads(
            token,
            max_age=int(current_app.config['PERMANENT_SESSION_LIFETIME'].total_seconds())
        )
    except BadSignature:
        return None

    if not isinstance(payload, dict):
        return None

    user_id = payload.get('user_id')
    if not user_id:
        return None

    user = AdminUser.query.get(user_id)
    return user if user and user.is_active else None


@login_manager.unauthorized_handler
def unauthorized():
    return jsonify({'error': 'Authentication required'}), 401


def initialize_demo_database(app):
    if not app.config['SQLALCHEMY_DATABASE_URI'].startswith('sqlite:'):
        raise RuntimeError('Demo mode requires a SQLite database.')

    demo_password = os.getenv('DEMO_ADMIN_PASSWORD')
    if not demo_password:
        raise RuntimeError('DEMO_ADMIN_PASSWORD must be set in demo mode.')

    with app.app_context():
        migrate_demo_whatsapp_data()
        migrate_demo_mobile_uniqueness()
        db.create_all()

        admin = AdminUser.query.filter_by(username='demo').first()
        if not admin:
            admin = AdminUser(
                username='demo',
                password_hash=bcrypt.hashpw(
                    demo_password.encode('utf-8'),
                    bcrypt.gensalt()
                ).decode('utf-8'),
                full_name='Demo Administrator',
                role='super_admin',
                is_active=True,
            )
            db.session.add(admin)
            db.session.flush()

        if not SocietySettings.query.first():
            db.session.add(SocietySettings(
                society_name='Samaj Society Demo',
                society_name_hi='समाज सोसाइटी डेमो',
                society_name_gu='સમાજ સોસાયટી ડેમો',
                monthly_amount=1000.00,
                collection_due_date=10,
                timezone='Asia/Kolkata',
                language_default='hi',
            ))

        if not Member.query.first():
            members = [
                Member(
                    member_id='DEMO001',
                    full_name='Demo Member One',
                    mobile='0000000001',
                    address='Sample address - demo data',
                    city='Demo City',
                    state='Gujarat',
                    joining_date=date.today(),
                    is_active=True,
                    created_by=admin.id,
                ),
                Member(
                    member_id='DEMO002',
                    full_name='Demo Member Two',
                    mobile='0000000002',
                    address='Sample address - demo data',
                    city='Demo City',
                    state='Gujarat',
                    joining_date=date.today(),
                    is_active=True,
                    created_by=admin.id,
                ),
            ]
            db.session.add_all(members)
            db.session.flush()
            today = date.today()
            db.session.add_all([
                MonthlyCollection(
                    member_id=members[0].id,
                    collection_month=today.month,
                    collection_year=today.year,
                    monthly_amount=1000.00,
                    cash_received=1000.00,
                    payment_status='paid',
                    payment_date=today,
                ),
                MonthlyCollection(
                    member_id=members[1].id,
                    collection_month=today.month,
                    collection_year=today.year,
                    monthly_amount=1000.00,
                    cash_received=0.00,
                    payment_status='pending',
                ),
            ])

        db.session.commit()


def migrate_demo_mobile_uniqueness():
    """Remove the legacy SQLite unique index on member mobile numbers."""
    with db.engine.connect() as connection:
        if not connection.exec_driver_sql(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='members'"
        ).first():
            return

        indexes = connection.exec_driver_sql("PRAGMA index_list('members')").fetchall()
        unique_mobile_index = None
        for index in indexes:
            if not index[2]:
                continue
            columns = connection.exec_driver_sql(
                f"PRAGMA index_info('{index[1]}')"
            ).fetchall()
            if [column[2] for column in columns] == ['mobile']:
                unique_mobile_index = index[1]
                break

        if not unique_mobile_index:
            return

        connection.commit()
        connection.exec_driver_sql('PRAGMA foreign_keys=OFF')
        connection.commit()
        try:
            with connection.begin():
                migration_metadata = MetaData()
                AdminUser.__table__.to_metadata(migration_metadata)
                temp_table = Member.__table__.to_metadata(
                    migration_metadata,
                    name='members_shared_mobile',
                )
                temp_table.create(connection)
                columns = ', '.join(
                    connection.dialect.identifier_preparer.quote(column.name)
                    for column in Member.__table__.columns
                )
                connection.exec_driver_sql(
                    f'INSERT INTO members_shared_mobile ({columns}) '
                    f'SELECT {columns} FROM members'
                )
                connection.exec_driver_sql('DROP TABLE members')
                connection.exec_driver_sql(
                    'ALTER TABLE members_shared_mobile RENAME TO members'
                )
            logger.info('Migrated demo database to allow shared member mobile numbers')
        finally:
            if connection.in_transaction():
                connection.rollback()
            connection.exec_driver_sql('PRAGMA foreign_keys=ON')
            connection.commit()


def migrate_demo_whatsapp_data():
    """Remove legacy WhatsApp data from the demo SQLite database."""
    with db.engine.begin() as connection:
        tables = {
            row[0] for row in connection.exec_driver_sql(
                "SELECT name FROM sqlite_master WHERE type='table'"
            )
        }
        if 'whatsapp_logs' in tables:
            connection.exec_driver_sql('DROP TABLE whatsapp_logs')

        legacy_columns = {
            'members': ('whatsapp_number',),
            'society_settings': (
                'reminder_date',
                'whatsapp_business_id',
                'whatsapp_access_token',
                'whatsapp_phone_number_id',
            ),
            'monthly_collections': (
                'reminder_sent',
                'reminder_sent_date',
                'confirmation_sent',
                'confirmation_sent_date',
            ),
        }
        for table, columns in legacy_columns.items():
            if table not in tables:
                continue
            existing_columns = {
                row[1] for row in connection.exec_driver_sql(
                    f'PRAGMA table_info("{table}")'
                )
            }
            for column in columns:
                if column in existing_columns:
                    connection.exec_driver_sql(
                        f'ALTER TABLE "{table}" DROP COLUMN "{column}"'
                    )


def create_app(config_name='development'):
    """Application factory"""
    
    app = Flask(__name__, static_folder=None)
    app.config.from_object(config[config_name])
    app.config['DEMO_MODE'] = os.getenv('DEMO_MODE', '').lower() == 'true'
    
    # Initialize extensions
    db.init_app(app)
    if not app.config['DEMO_MODE']:
        CORS(app, supports_credentials=True)
    login_manager.init_app(app)
    login_manager.login_view = 'auth.login'
    
    # Create upload and reports directories
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    os.makedirs(app.config['REPORTS_FOLDER'], exist_ok=True)
    os.makedirs(app.config['LOG_FOLDER'], exist_ok=True)
    
    # Initialize services
    app.calculation_service = CalculationService(db)
    
    # Initialize scheduler
    app.scheduler = MonthlyCollectionScheduler(app, db)
    
    # Register blueprints
    from routes import auth, members, collections, loans, fines, reports, dashboard, homepage, reports_export
    from routes import settings as settings_routes
    
    app.register_blueprint(auth.bp)
    app.register_blueprint(members.bp)
    app.register_blueprint(collections.bp)
    app.register_blueprint(loans.bp)
    app.register_blueprint(fines.bp)
    app.register_blueprint(reports.bp)
    app.register_blueprint(reports_export.bp)
    app.register_blueprint(dashboard.bp)
    app.register_blueprint(homepage.bp)
    app.register_blueprint(settings_routes.bp)
    
    # Health check endpoint
    @app.route('/health')
    def health_check():
        return jsonify({'status': 'ok', 'message': 'Samaj Society Management System is running'}), 200
    
    frontend_build_dir = os.getenv(
        'FRONTEND_BUILD_DIR',
        os.path.join(os.path.dirname(__file__), 'frontend_build')
    )

    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def serve_frontend(path):
        if path == 'api' or path.startswith('api/'):
            return jsonify({'error': 'Not found'}), 404

        index_path = os.path.join(frontend_build_dir, 'index.html')
        if not os.path.isfile(index_path):
            return jsonify({'error': 'Not found'}), 404

        requested_path = os.path.join(frontend_build_dir, path)
        if path and os.path.isfile(requested_path):
            return send_from_directory(frontend_build_dir, path)
        return send_from_directory(frontend_build_dir, 'index.html')

    # Error handlers
    @app.errorhandler(404)
    def not_found(error):
        return jsonify({'error': 'Not found'}), 404
    
    @app.errorhandler(500)
    def internal_error(error):
        db.session.rollback()
        logger.error(f"Internal error: {str(error)}")
        return jsonify({'error': 'Internal server error'}), 500
    
    if app.config['DEMO_MODE']:
        initialize_demo_database(app)

    # Start scheduler
    if not app.config['DEMO_MODE']:
        try:
            app.scheduler.start()
            logger.info("Scheduler started successfully")
        except Exception as e:
            logger.error(f"Error starting scheduler: {str(e)}")
    
    logger.info(f"Samaj Society Management System started in {config_name} mode")
    
    return app


if __name__ == '__main__':
    app = create_app(os.getenv('FLASK_ENV', 'development'))
    app.run(host='0.0.0.0', port=5000, debug=app.config['DEBUG'])
