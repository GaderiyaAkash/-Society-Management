"""
Main Flask Application for Samaj Society Management System
"""
import os
import logging
from flask import Flask, current_app, jsonify, request
from flask_cors import CORS
from flask_login import LoginManager
from itsdangerous import BadSignature, URLSafeTimedSerializer
from config import config
from models import db, AdminUser
from services.scheduler import MonthlyCollectionScheduler
from services.whatsapp_service import WhatsAppService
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


def create_app(config_name='development'):
    """Application factory"""
    
    app = Flask(__name__)
    app.config.from_object(config[config_name])
    
    # Initialize extensions
    db.init_app(app)
    CORS(app, supports_credentials=True)
    login_manager.init_app(app)
    login_manager.login_view = 'auth.login'
    
    # Create upload and reports directories
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    os.makedirs(app.config['REPORTS_FOLDER'], exist_ok=True)
    os.makedirs(app.config['LOG_FOLDER'], exist_ok=True)
    
    # Initialize services
    app.calculation_service = CalculationService(db)
    
    # Initialize WhatsApp service (will be configured from database settings)
    app.whatsapp_service = None
    
    # Initialize scheduler
    app.scheduler = MonthlyCollectionScheduler(app, db, app.whatsapp_service)
    
    # Register blueprints
    from routes import auth, members, collections, loans, fines, reports, whatsapp, dashboard, homepage, reports_export
    from routes import settings as settings_routes
    
    app.register_blueprint(auth.bp)
    app.register_blueprint(members.bp)
    app.register_blueprint(collections.bp)
    app.register_blueprint(loans.bp)
    app.register_blueprint(fines.bp)
    app.register_blueprint(reports.bp)
    app.register_blueprint(reports_export.bp)
    app.register_blueprint(whatsapp.bp)
    app.register_blueprint(dashboard.bp)
    app.register_blueprint(homepage.bp)
    app.register_blueprint(settings_routes.bp)
    
    # Health check endpoint
    @app.route('/health')
    def health_check():
        return jsonify({'status': 'ok', 'message': 'Samaj Society Management System is running'}), 200
    
    # Error handlers
    @app.errorhandler(404)
    def not_found(error):
        return jsonify({'error': 'Not found'}), 404
    
    @app.errorhandler(500)
    def internal_error(error):
        db.session.rollback()
        logger.error(f"Internal error: {str(error)}")
        return jsonify({'error': 'Internal server error'}), 500
    
    # Initialize WhatsApp service from database settings
    with app.app_context():
        try:
            from models import SocietySettings
            soc_settings = SocietySettings.query.first()
            if soc_settings and soc_settings.whatsapp_access_token and soc_settings.whatsapp_phone_number_id:
                app.whatsapp_service = WhatsAppService(
                    soc_settings.whatsapp_access_token,
                    soc_settings.whatsapp_phone_number_id
                )
                logger.info("WhatsApp service initialized")
            else:
                logger.warning("WhatsApp not configured in database settings")
        except Exception as e:
            logger.error(f"Error initializing WhatsApp service: {str(e)}")
    
    # Start scheduler
    try:
        app.scheduler.start()
        logger.info("Scheduler started successfully")
    except Exception as e:
        logger.error(f"Error starting scheduler: {str(e)}")
    
    logger.info(f"Samaj Society Management System started in {config_name} mode")
    
    return app


if __name__ == '__main__':
    app = create_app(os.getenv('FLASK_ENV', 'development'))
    app.run(host='0.0.0.0', port=5000, debug=True)
