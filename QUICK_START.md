# Quick Start Guide - Samaj Society Management System

## Prerequisites
- Python 3.8+
- MySQL 5.7+
- Node.js 14+ (for frontend)
- WhatsApp Business Account (optional, for WhatsApp features)

## Step 1: Database Setup (5 minutes)

### Install MySQL
```bash
# Windows: Download from https://dev.mysql.com/downloads/installer/
# Linux: sudo apt-get install mysql-server
# Mac: brew install mysql
```

### Create Database
```bash
# Login to MySQL
mysql -u root -p

# Create database (or run the schema file)
CREATE DATABASE samaj_society CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
EXIT;

# Import schema
mysql -u root -p samaj_society < database/schema.sql
```

## Step 2: Backend Setup (10 minutes)

### Create Virtual Environment
```bash
cd backend

# Create virtual environment
python -m venv venv

# Activate it
# Windows:
venv\Scripts\activate

# Linux/Mac:
source venv/bin/activate
```

### Install Dependencies
```bash
pip install -r requirements.txt
```

### Configure Environment
```bash
# Copy example env file
# Windows:
copy .env.example .env

# Linux/Mac:
cp .env.example .env

# Edit .env file with your settings
# Minimum required:
# - MYSQL_PASSWORD (your MySQL root password)
# - SECRET_KEY (generate a random string)
```

### Run Backend
```bash
python app.py
```

Backend will start at: **http://localhost:5000**

## Step 3: Access Admin Dashboard

### Default Login Credentials
- **URL**: http://localhost:5000
- **Username**: admin
- **Password**: admin123

⚠️ **IMPORTANT**: Change password immediately after first login!

## Step 4: Initial Configuration

### 1. Change Admin Password
- Login to admin dashboard
- Go to Profile/Settings
- Change password

### 2. Configure Society Settings
- Society name (English)
- Contact information
- Monthly amount (default: ₹1,000)
- Collection due date (default: 10th)
- Reminder date (default: 9th)

### 3. Add Members
- Go to Members section
- Click "Add New Member"
- Fill in details (name, mobile, address)
- Member ID is auto-generated (MEM001, MEM002, etc.)
- Mobile number must be unique

## Step 5: Monthly Collection Workflow

### Automatic Process (Scheduled)
The system automatically runs every 9th of the month:

1. **9:00 AM IST**: Creates monthly collection records for all active members
2. **10:00 AM IST**: Sends WhatsApp reminders to all members

### Manual Process (Admin Dashboard)

#### View Monthly Register
1. Go to Collections → Monthly Register
2. Select month and year
3. View complete register with all columns

#### Record Cash Payment
1. Find member in monthly register
2. Click "Record Payment"
3. Enter:
   - Cash received amount
   - Payment date
   - Remarks (optional)
4. Click Save
5. System automatically:
   - Updates payment status
   - Sends WhatsApp confirmation (if configured)

#### Add Fine
1. Find member in monthly register
2. Click "Add Fine"
3. Enter fine amount
4. Total amount updates automatically

#### Record Loan Repayment
1. Find member in monthly register
2. Click "Add Loan Repayment"
3. Enter repayment amount
4. System updates remaining loan automatically

## Step 6: WhatsApp Integration (Optional)

### Get WhatsApp Business API Credentials

1. Go to [Meta for Developers](https://developers.facebook.com/)
2. Create a Business App
3. Add WhatsApp Product
4. Get credentials:
   - Access Token
   - Phone Number ID
   - Business Account ID

### Configure in System

**Option 1: Environment Variables**
```env
# Add to backend/.env
WHATSAPP_ACCESS_TOKEN=your_token_here
WHATSAPP_PHONE_NUMBER_ID=your_phone_id_here
WHATSAPP_BUSINESS_ID=your_business_id_here
```

**Option 2: Admin Dashboard**
1. Go to Settings → WhatsApp Configuration
2. Enter credentials
3. Click Save
4. Test by sending a message

### WhatsApp Features
- ✅ Automatic payment reminders (9th of month)
- ✅ Automatic payment confirmations
- ✅ Manual message sending
- ✅ Delivery status tracking
- ✅ Retry failed messages

## Step 7: Testing the System

### Test Monthly Collection Creation
1. Go to Collections → Manual Creation
2. Select current month
3. Click "Create Collections"
4. Verify records created for all active members

### Test Payment Recording
1. Go to Monthly Register
2. Record payment for a member
3. Check:
   - Payment status updated
   - WhatsApp confirmation sent (if configured)
   - Audit log created

### Test Reports
1. Go to Reports
2. Generate:
   - Monthly Collection Report
   - Member Financial Statement
   - Pending Payments Report
   - Loan Outstanding Report

## Common Operations

### Add New Member
```
Members → Add Member
- Fill details
- Member ID auto-generated
- Save
```

### Deactivate Member
```
Members → Find Member → Toggle Status
- Member becomes inactive
- Future collections not created
```

### Give Loan to Member
```
Loans → Give Loan
- Select member
- Enter amount
- Save
- Loan balance tracked automatically
```

### View Dashboard
```
Dashboard shows:
- Total active members
- Expected vs collected amounts
- Pending collections
- Loan outstanding
- Fine summary
- Monthly trends (last 6 months)
```

## Important Notes

### Monthly Collection Rules
1. **Fixed Amount**: ₹1,000 per member (configurable)
2. **Auto-Creation**: 9th of every month
3. **Due Date**: 10th of every month
4. **Payment Mode**: CASH ONLY (no online payments)
5. **Data Retention**: Previous records NEVER deleted

### Calculations (Automatic)
- **Total Amount** = Monthly Amount + Fine + Loan Repayment
- **Remaining Loan** = Total Loans Given - Total Repayments
- **Payment Status** = Based on cash received vs total amount

### Security
- ✅ Bcrypt password hashing
- ✅ Session-based authentication
- ✅ Audit logging for all actions
- ✅ Role-based access control
- ✅ SQL injection prevention

## Troubleshooting

### Backend won't start
```bash
# Check MySQL is running
# Check database exists
# Check .env file is configured
# Check virtual environment is activated
```

### Database connection error
```bash
# Verify MySQL credentials in .env
# Ensure database samaj_society exists
# Check MySQL service is running
```

### WhatsApp not working
```bash
# Verify credentials in .env or admin settings
# Check phone number format (must include 91)
# Review WhatsApp logs in dashboard
# Ensure WhatsApp Business Account is active
```

### Scheduler not running
```bash
# Scheduler starts with Flask app
# Check application logs
# Verify timezone is Asia/Kolkata
# Ensure Flask app runs continuously
```

## Production Deployment

### Before Going Live
1. ✅ Change default admin password
2. ✅ Update SECRET_KEY in .env
3. ✅ Set FLASK_ENV=production
4. ✅ Configure HTTPS
5. ✅ Set up database backups
6. ✅ Configure WhatsApp properly
7. ✅ Test all features thoroughly

### Database Backup
```bash
# Daily backup recommended
mysqldump -u root -p samaj_society > backup_$(date +%Y%m%d).sql
```

## Support

For issues or questions:
1. Check application logs in `backend/logs/`
2. Review audit logs in database
3. Check WhatsApp logs for message issues
4. Review this documentation

## Next Steps

1. ✅ Complete initial setup
2. ✅ Add society members
3. ✅ Configure WhatsApp (optional)
4. ✅ Test monthly collection workflow
5. ✅ Set up committee members for homepage
6. ✅ Add announcements and events
7. ✅ Train admin users
8. ✅ Go live!

---

**System Ready!** 🎉

You can now manage your society's monthly collections, loans, fines, and member data efficiently with automatic WhatsApp notifications!
