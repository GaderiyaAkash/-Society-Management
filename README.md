# Samaj Society Management & Monthly Collection Website

A complete, modern, professional and responsive website for managing Indian Samaj (community welfare society) operations, including member management, monthly cash collections, fines, loans, and automatic WhatsApp notifications.

## 🎯 Key Features

### Core Functionality
- **Member Management**: Add, edit, activate/deactivate members with automatic Member ID generation
- **Monthly Collection System**: Fixed ₹1,000 monthly contribution (configurable)
- **Automatic Monthly Scheduler**: Auto-creates collection records on the 9th of every month
- **WhatsApp Integration**: Automatic payment reminders and payment confirmations
- **Loan Management**: Track loans given and repayments with automatic balance calculation
- **Shared Loan Funding**: Record which society members contribute to a borrower's loan, and record standalone repayments against the borrower's combined balance without changing monthly collections
- **Fine Management**: Record and track fines with monthly integration
- **Financial Reports**: Comprehensive daily, monthly, and yearly reports with PDF/Excel export

### Monthly Collection Register Columns
1. Sr. No.
2. Member Name
3. Monthly Amount (₹1,000)
4. Fine
5. Taken Loan
6. Loan Submit
7. Remaining Loan Amount (Automatic)
8. Total Amount (Automatic)
9. Cash Received
10. Payment Status
11. Payment Date

### Automatic Calculations
- **Total Amount** = Monthly Amount + Fine + Loan Repayment
- **Remaining Loan** = Cumulative Loan Taken - Cumulative Loan Repayment
- **Payment Status** = Auto-updated based on cash received

### WhatsApp Automation
- **Reminder on 9th**: Automatic payment reminder to all active members
- **Payment Confirmation**: Sent immediately when admin records cash payment
- **Official Meta WhatsApp Business Cloud API** integration
- Delivery status tracking and retry mechanism

## 🛠️ Technology Stack

- **Frontend**: React.js with responsive design
- **Mobile App**: Expo / React Native for iOS and Android
- **Backend**: Python Flask
- **Database**: MySQL
- **WhatsApp**: Meta WhatsApp Business Cloud API
- **Scheduler**: APScheduler with IST timezone
- **Reports**: PDF (ReportLab) and Excel (openpyxl)
- **Authentication**: Flask-Login sessions and signed mobile bearer tokens, with bcrypt password hashing

## 📋 Requirements

- Python 3.8 or higher
- MySQL 5.7 or higher
- Node.js 14 or higher (for React frontend)
- WhatsApp Business Account (for WhatsApp API)

## 🚀 Installation

### 1. Database Setup

```bash
# Create database and import schema
mysql -u root -p < database/schema.sql
```

Members may share mobile or WhatsApp numbers across multiple member IDs. For an existing MySQL database, back it up and apply the relevant scripts in `database/migrations/` once: `allow_shared_member_mobile_numbers.sql` removes the old unique mobile index, and `add_loan_contributors.sql` creates the shared-loan lender table.

### 2. Backend Setup

```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Create .env file
copy .env.example .env  # Windows
cp .env.example .env    # Linux/Mac
```

### 3. Configure Environment Variables

Create `backend/.env`:

```env
# Flask Configuration
SECRET_KEY=your-secret-key-change-in-production
FLASK_ENV=development

# Database Configuration
MYSQL_HOST=localhost
MYSQL_USER=root
MYSQL_PASSWORD=your_mysql_password
MYSQL_DB=samaj_society
MYSQL_PORT=3306

# WhatsApp Business Cloud API
WHATSAPP_ACCESS_TOKEN=your_whatsapp_access_token
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_BUSINESS_ID=your_business_id
```

### 4. WhatsApp Business API Setup

1. Go to [Meta for Developers](https://developers.facebook.com/)
2. Create a Business App
3. Add WhatsApp Product
4. Get your credentials:
   - Access Token
   - Phone Number ID
   - Business Account ID
5. Configure webhook (optional)
6. Add these credentials to `.env` file

### 5. Run Backend Application

```bash
cd backend
python app.py
```

The backend will start on `http://localhost:5000`

### 6. Frontend Setup (React)

```bash
cd frontend
npm install
npm start
```

The frontend will start on `http://localhost:3000`

## 📱 iOS and Android App

The Expo admin app provides secure sign-in, society financial summaries, member search, monthly registers, and cash-payment recording. Configure the backend URL and follow the [mobile setup guide](mobile/README.md).

## 🌐 Free Public Demo

The repository includes a Render Blueprint and Docker setup for a free, public demo. To deploy it, sign in to Render, create a new Blueprint from this GitHub repository, and deploy `render.yaml`.

The demo uses SQLite on temporary storage and only synthetic sample records. Data can reset when the free service restarts or redeploys; do not enter real society/member information. WhatsApp credentials, test messages, notifications, and the monthly scheduler are disabled in demo mode.

Demo login: **demo** / **demo123456**

Free hosting is for demonstrations only, not production use with real society data.

## 📱 Default Admin Credentials

**⚠️ IMPORTANT: Change these credentials immediately after first login**

- **Username**: admin
- **Password**: admin123

## 🔐 Security Features

- Bcrypt password hashing
- Flask-Login session management
- Role-based access control
- Audit logging for all admin actions
- Input validation and SQL injection prevention
- HTTPS recommended for production

## 📊 Database Schema

The system includes the following main tables:

- `admin_users`: Admin user accounts
- `members`: Society members
- `monthly_collections`: Monthly payment records
- `loan_transactions`: Loan given and repayments
- `fine_records`: Fine records
- `whatsapp_logs`: WhatsApp message logs
- `audit_logs`: System audit trail
- `society_settings`: Configuration settings
- `committee_members`: Committee for homepage
- `announcements`: Society announcements
- `events`: Upcoming events

## 🤖 Automatic Scheduler

The system includes an automatic scheduler that runs:

**Every 9th of the month at 9:00 AM IST:**
- Creates monthly collection records for all active members
- Sets monthly amount to ₹1,000 (or configured amount)

**Every 9th of the month at 10:00 AM IST:**
- Sends WhatsApp payment reminders to all members with pending payments
- Reminder message in Hindi/English/Gujarati

## 💰 Monthly Collection Workflow

1. **Day 9 (Automatic)**:
   - System creates collection records
   - System sends WhatsApp reminders

2. **Day 10 (Due Date)**:
   - Members pay cash to society

3. **Admin Records Payment**:
   - Admin logs into dashboard
   - Enters cash received amount
   - System auto-calculates payment status
   - System sends WhatsApp payment confirmation

4. **Throughout Month**:
   - Admin can add fines
   - Admin can record loan repayments
   - Automatic updates to totals

## 📈 Reports Available

1. **Dashboard Summary**
   - Total active members
   - Expected vs collected amounts
   - Pending collections
   - Loan outstanding
   - Fine summary

2. **Monthly Collection Report**
   - Complete register with all columns
   - Export to PDF/Excel

3. **Member Financial Statement**
   - Complete payment history
   - Loan details
   - Fine history

4. **Loan Report**
   - All loan transactions
   - Outstanding balances

5. **Fine Report**
   - All fine records
   - Paid vs unpaid

## 🌐 Multi-Language Support

- **Hindi** (हिंदी) - Default
- **Gujarati** (ગુજરાતી)
- **English**

WhatsApp messages and UI text available in all three languages.

## 🎨 Design Theme

**Indian Society Theme**
- Primary Color: Navy Blue (#001f3f)
- Secondary Color: Saffron (#FF9933)
- Accent: White (#FFFFFF)
- Currency: Indian Rupees (₹)

## 📞 Support & Maintenance

### Database Backup
Recommended to backup MySQL database daily:

```bash
mysqldump -u root -p samaj_society > backup_$(date +%Y%m%d).sql
```

### View Scheduler Status
Check if automatic scheduler is running in application logs.

### Manual Collection Creation
If scheduler fails, admin can manually trigger collection creation from the dashboard.

### WhatsApp Message Logs
All WhatsApp messages are logged in `whatsapp_logs` table with status tracking.

## 🔧 Troubleshooting

### Scheduler Not Running
- Check application logs
- Verify timezone is set to Asia/Kolkata
- Ensure Flask app is running continuously

### WhatsApp Messages Not Sending
- Verify WhatsApp API credentials in settings
- Check phone number format (must include 91 country code)
- Review `whatsapp_logs` table for error messages
- Ensure WhatsApp Business Account is active

### Database Connection Error
- Verify MySQL is running
- Check database credentials in `.env`
- Ensure database `samaj_society` exists

## 📄 License

This project is built for Samaj Society management. All rights reserved.

## ⚠️ Important Notes

1. **CASH ONLY**: System is designed for cash-only payments. No online payment integration.
2. **Monthly Amount**: Default is ₹1,000 but configurable in settings.
3. **Data Retention**: Previous month records are NEVER deleted or overwritten.
4. **Loan Tracking**: Loan balances carry forward across all months automatically.
5. **WhatsApp Compliance**: Use approved message templates for business-initiated messages as per Meta policies.

## 🎯 Next Steps After Installation

1. ✅ Change default admin password
2. ✅ Configure society settings (name, logo, contact info)
3. ✅ Add WhatsApp API credentials
4. ✅ Add society members
5. ✅ Configure committee members for homepage
6. ✅ Test automatic scheduler
7. ✅ Test WhatsApp integration
8. ✅ Create announcements and events
9. ✅ Start monthly collection process

## 📞 Admin Dashboard Access

After installation, access the admin dashboard at:
```
http://localhost:3000/admin
```

Login with default credentials and change password immediately.

---

**Built for Indian Samaj Communities** 🙏
