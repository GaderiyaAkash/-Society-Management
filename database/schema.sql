-- Samaj Society Management System Database Schema

CREATE DATABASE IF NOT EXISTS samaj_society CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE samaj_society;

-- Admin Users Table
CREATE TABLE admin_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    mobile VARCHAR(15),
    role ENUM('super_admin', 'admin', 'accountant') DEFAULT 'admin',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP NULL,
    INDEX idx_username (username),
    INDEX idx_is_active (is_active)
) ENGINE=InnoDB;

-- Society Settings Table
CREATE TABLE society_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    society_name VARCHAR(200) NOT NULL,
    society_name_hi VARCHAR(200),
    society_name_gu VARCHAR(200),
    logo_path VARCHAR(255),
    monthly_amount DECIMAL(10,2) DEFAULT 1000.00,
    collection_due_date INT DEFAULT 10,
    reminder_date INT DEFAULT 9,
    address TEXT,
    contact_number VARCHAR(15),
    email VARCHAR(100),
    whatsapp_business_id VARCHAR(100),
    whatsapp_access_token VARCHAR(500),
    whatsapp_phone_number_id VARCHAR(100),
    timezone VARCHAR(50) DEFAULT 'Asia/Kolkata',
    language_default ENUM('en', 'hi', 'gu') DEFAULT 'hi',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Insert default settings
INSERT INTO society_settings (society_name, society_name_hi, society_name_gu, monthly_amount, collection_due_date, reminder_date)
VALUES ('Samaj Society', 'समाज सोसाइटी', 'સમાજ સોસાયટી', 1000.00, 10, 9);

-- Members Table
CREATE TABLE members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    member_id VARCHAR(20) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    mobile VARCHAR(15) NOT NULL,
    whatsapp_number VARCHAR(15),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100) DEFAULT 'Gujarat',
    pincode VARCHAR(10),
    aadhar_number VARCHAR(12),
    joining_date DATE NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    deactivation_date DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by INT,
    INDEX idx_member_id (member_id),
    INDEX idx_mobile (mobile),
    INDEX idx_is_active (is_active),
    INDEX idx_full_name (full_name),
    FOREIGN KEY (created_by) REFERENCES admin_users(id)
) ENGINE=InnoDB;

-- Monthly Collections Table
CREATE TABLE monthly_collections (
    id INT AUTO_INCREMENT PRIMARY KEY,
    member_id INT NOT NULL,
    collection_month INT NOT NULL,
    collection_year INT NOT NULL,
    monthly_amount DECIMAL(10,2) NOT NULL DEFAULT 1000.00,
    fine_amount DECIMAL(10,2) DEFAULT 0.00,
    loan_repayment DECIMAL(10,2) DEFAULT 0.00,
    total_amount DECIMAL(10,2) GENERATED ALWAYS AS (monthly_amount + fine_amount + loan_repayment) STORED,
    cash_received DECIMAL(10,2) DEFAULT 0.00,
    payment_status ENUM('pending', 'partial', 'paid') DEFAULT 'pending',
    payment_date DATE NULL,
    payment_mode VARCHAR(20) DEFAULT 'CASH',
    remarks TEXT,
    reminder_sent BOOLEAN DEFAULT FALSE,
    reminder_sent_date TIMESTAMP NULL,
    confirmation_sent BOOLEAN DEFAULT FALSE,
    confirmation_sent_date TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    recorded_by INT,
    UNIQUE KEY unique_member_month (member_id, collection_month, collection_year),
    INDEX idx_member_month_year (member_id, collection_month, collection_year),
    INDEX idx_payment_status (payment_status),
    INDEX idx_collection_period (collection_year, collection_month),
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
    FOREIGN KEY (recorded_by) REFERENCES admin_users(id)
) ENGINE=InnoDB;

-- Loan Transactions Table
CREATE TABLE loan_transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    member_id INT NOT NULL,
    transaction_type ENUM('loan_given', 'loan_repayment') NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    transaction_date DATE NOT NULL,
    collection_month INT,
    collection_year INT,
    description TEXT,
    payment_mode VARCHAR(20) DEFAULT 'CASH',
    receipt_number VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    recorded_by INT,
    INDEX idx_member_id (member_id),
    INDEX idx_transaction_type (transaction_type),
    INDEX idx_transaction_date (transaction_date),
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
    FOREIGN KEY (recorded_by) REFERENCES admin_users(id)
) ENGINE=InnoDB;

-- Loan Contributors Table
CREATE TABLE loan_contributors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    loan_transaction_id INT NOT NULL,
    lender_member_id INT NOT NULL,
    UNIQUE KEY unique_loan_contributor (loan_transaction_id, lender_member_id),
    INDEX idx_loan_contributor_lender (lender_member_id),
    FOREIGN KEY (loan_transaction_id) REFERENCES loan_transactions(id) ON DELETE CASCADE,
    FOREIGN KEY (lender_member_id) REFERENCES members(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Fine Records Table
CREATE TABLE fine_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    member_id INT NOT NULL,
    fine_amount DECIMAL(10,2) NOT NULL,
    fine_month INT NOT NULL,
    fine_year INT NOT NULL,
    reason VARCHAR(255) NOT NULL,
    applied_date DATE NOT NULL,
    is_paid BOOLEAN DEFAULT FALSE,
    payment_date DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    recorded_by INT,
    INDEX idx_member_fine (member_id, fine_year, fine_month),
    INDEX idx_is_paid (is_paid),
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE,
    FOREIGN KEY (recorded_by) REFERENCES admin_users(id)
) ENGINE=InnoDB;

-- WhatsApp Notification Logs Table
CREATE TABLE whatsapp_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    member_id INT NOT NULL,
    message_type ENUM('reminder', 'confirmation', 'general') NOT NULL,
    message_content TEXT NOT NULL,
    whatsapp_number VARCHAR(15) NOT NULL,
    collection_month INT,
    collection_year INT,
    status ENUM('sent', 'failed', 'pending') DEFAULT 'pending',
    whatsapp_message_id VARCHAR(100),
    error_message TEXT,
    sent_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    retry_count INT DEFAULT 0,
    INDEX idx_member_id (member_id),
    INDEX idx_status (status),
    INDEX idx_message_type (message_type),
    INDEX idx_sent_at (sent_at),
    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Audit Logs Table
CREATE TABLE audit_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admin_id INT NOT NULL,
    action_type VARCHAR(50) NOT NULL,
    table_name VARCHAR(50),
    record_id INT,
    old_value TEXT,
    new_value TEXT,
    ip_address VARCHAR(45),
    user_agent VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_admin_id (admin_id),
    INDEX idx_action_type (action_type),
    INDEX idx_created_at (created_at),
    FOREIGN KEY (admin_id) REFERENCES admin_users(id)
) ENGINE=InnoDB;

-- Committee Members Table (for homepage display)
CREATE TABLE committee_members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    position VARCHAR(100) NOT NULL,
    position_hi VARCHAR(100),
    position_gu VARCHAR(100),
    photo_path VARCHAR(255),
    mobile VARCHAR(15),
    email VARCHAR(100),
    display_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_display_order (display_order),
    INDEX idx_is_active (is_active)
) ENGINE=InnoDB;

-- Announcements Table
CREATE TABLE announcements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    title_hi VARCHAR(200),
    title_gu VARCHAR(200),
    content TEXT NOT NULL,
    content_hi TEXT,
    content_gu TEXT,
    announcement_date DATE NOT NULL,
    expiry_date DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT,
    INDEX idx_announcement_date (announcement_date),
    INDEX idx_is_active (is_active),
    FOREIGN KEY (created_by) REFERENCES admin_users(id)
) ENGINE=InnoDB;

-- Events Table
CREATE TABLE events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    event_name VARCHAR(200) NOT NULL,
    event_name_hi VARCHAR(200),
    event_name_gu VARCHAR(200),
    description TEXT,
    description_hi TEXT,
    description_gu TEXT,
    event_date DATE NOT NULL,
    event_time TIME,
    venue VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_by INT,
    INDEX idx_event_date (event_date),
    INDEX idx_is_active (is_active),
    FOREIGN KEY (created_by) REFERENCES admin_users(id)
) ENGINE=InnoDB;

-- View: Member Loan Balance
CREATE VIEW vw_member_loan_balance AS
SELECT 
    m.id AS member_id,
    m.full_name,
    COALESCE(SUM(CASE WHEN lt.transaction_type = 'loan_given' THEN lt.amount ELSE 0 END), 0) AS total_loan_taken,
    COALESCE(SUM(CASE WHEN lt.transaction_type = 'loan_repayment' THEN lt.amount ELSE 0 END), 0) AS total_loan_repaid,
    COALESCE(SUM(CASE WHEN lt.transaction_type = 'loan_given' THEN lt.amount ELSE 0 END), 0) - 
    COALESCE(SUM(CASE WHEN lt.transaction_type = 'loan_repayment' THEN lt.amount ELSE 0 END), 0) AS remaining_loan
FROM members m
LEFT JOIN loan_transactions lt ON m.id = lt.member_id
WHERE m.is_active = TRUE
GROUP BY m.id, m.member_id, m.full_name;

-- View: Monthly Collection Summary
CREATE VIEW vw_monthly_summary AS
SELECT 
    mc.collection_year,
    mc.collection_month,
    COUNT(DISTINCT mc.member_id) AS total_members,
    SUM(mc.monthly_amount) AS total_monthly_amount,
    SUM(mc.fine_amount) AS total_fine_amount,
    SUM(mc.loan_repayment) AS total_loan_repayment,
    SUM(mc.total_amount) AS total_expected,
    SUM(mc.cash_received) AS total_collected,
    SUM(mc.total_amount - mc.cash_received) AS total_pending,
    SUM(CASE WHEN mc.payment_status = 'paid' THEN 1 ELSE 0 END) AS paid_count,
    SUM(CASE WHEN mc.payment_status = 'pending' THEN 1 ELSE 0 END) AS pending_count
FROM monthly_collections mc
GROUP BY mc.collection_year, mc.collection_month;

-- View: Member Financial Statement
CREATE VIEW vw_member_financial_statement AS
SELECT 
    m.id AS member_id,
    m.full_name,
    m.mobile,
    m.is_active,
    COUNT(DISTINCT CONCAT(mc.collection_year, '-', mc.collection_month)) AS total_months,
    SUM(mc.monthly_amount) AS total_monthly_contribution,
    SUM(mc.fine_amount) AS total_fines,
    SUM(mc.loan_repayment) AS total_loan_repayment,
    SUM(mc.cash_received) AS total_paid,
    SUM(mc.total_amount - mc.cash_received) AS total_pending,
    lb.remaining_loan
FROM members m
LEFT JOIN monthly_collections mc ON m.id = mc.member_id
LEFT JOIN vw_member_loan_balance lb ON m.id = lb.member_id
GROUP BY m.id, m.member_id, m.full_name, m.mobile, m.is_active, lb.remaining_loan;

-- Create default admin user (password: admin123 - MUST BE CHANGED)
-- Password hash for 'admin123' using bcrypt
INSERT INTO admin_users (username, password_hash, full_name, role)
VALUES ('admin', '$2b$12$/KLb6XPlmoEI4gqvL2SjYu7x.dgELnyir1p/rx4nQTByWGyeXqZYi', 'Super Admin', 'super_admin');
