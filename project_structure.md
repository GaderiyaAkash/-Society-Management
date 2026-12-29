# Samaj Society Management System - Project Structure

## Technology Stack
- **Frontend**: React.js with responsive design
- **Mobile**: Expo / React Native for iOS and Android
- **Backend**: Python Flask
- **Database**: MySQL
- **Scheduler**: APScheduler
- **Authentication**: Flask-Login sessions and signed mobile bearer tokens

## Project Directory Structure
```
samaj-society/
├── backend/
│   ├── app.py                      # Main Flask application
│   ├── config.py                   # Configuration settings
│   ├── models.py                   # Database models
│   ├── routes/
│   │   ├── auth.py                 # Authentication routes
│   │   ├── members.py              # Member management
│   │   ├── collections.py          # Monthly collection management
│   │   ├── loans.py                # Loan management
│   │   ├── fines.py                # Fine management
│   │   ├── reports.py              # Financial reports
│   ├── services/
│   │   ├── scheduler.py            # Monthly auto-collection scheduler
│   │   └── calculation_service.py  # Financial calculations
│   ├── utils/
│   │   ├── validators.py           # Input validation
│   │   └── helpers.py              # Helper functions
│   └── requirements.txt            # Python dependencies
├── frontend/
│   ├── public/
│   │   ├── index.html
│   │   └── logo.png
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/             # Reusable components
│   │   │   ├── home/               # Homepage components
│   │   │   ├── admin/              # Admin dashboard
│   │   │   ├── members/            # Member management
│   │   │   └── reports/            # Reports components
│   │   ├── services/
│   │   │   └── api.js              # API calls
│   │   ├── styles/
│   │   │   └── theme.css           # Indian theme colors
│   │   ├── i18n/                   # Translations
│   │   │   ├── hi.json             # Hindi
│   │   │   ├── gu.json             # Gujarati
│   │   │   └── en.json             # English
│   │   ├── App.js
│   │   └── index.js
│   └── package.json
├── mobile/
│   ├── App.tsx                     # Native admin screens
│   ├── api.ts                      # API client and secure token storage
│   ├── app.json                    # Expo app configuration
│   └── README.md                   # Mobile setup guide
├── database/
│   └── schema.sql                  # Database schema
└── README.md
```

## Color Scheme
- **Primary**: Navy Blue (#001f3f)
- **Secondary**: Saffron (#FF9933)
- **Accent**: White (#FFFFFF)
- **Success**: Green (#28a745)
- **Warning**: Orange (#ffc107)
- **Danger**: Red (#dc3545)

## Key Features Implementation Order
1. Database schema and models
2. Backend API structure
3. Admin authentication
4. Member management
5. Monthly collection register
6. Automatic monthly scheduler
7. Loan management
8. Fine management
9. Financial reports
10. Frontend UI components
11. Multi-language support
