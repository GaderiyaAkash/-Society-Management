-- Remove WhatsApp configuration, member numbers, notification logs, and flags.
-- Back up the database before applying; WhatsApp-related data will be deleted.
DROP TABLE IF EXISTS whatsapp_logs;

ALTER TABLE society_settings
    DROP COLUMN reminder_date,
    DROP COLUMN whatsapp_business_id,
    DROP COLUMN whatsapp_access_token,
    DROP COLUMN whatsapp_phone_number_id;

ALTER TABLE members
    DROP COLUMN whatsapp_number;

ALTER TABLE monthly_collections
    DROP COLUMN reminder_sent,
    DROP COLUMN reminder_sent_date,
    DROP COLUMN confirmation_sent,
    DROP COLUMN confirmation_sent_date;
