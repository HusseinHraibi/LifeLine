ALTER TABLE users ADD COLUMN suspended_at DATETIME NULL DEFAULT NULL;
ALTER TABLE blood_requests ADD COLUMN
  status ENUM('open', 'fulfilled', 'cancelled') NOT NULL DEFAULT 'open';
ALTER TABLE contact_messages ADD COLUMN category ENUM('general', 'technical', 'report') NOT NULL DEFAULT 'general';
ALTER TABLE contact_messages ADD COLUMN status ENUM('open', 'resolved') NOT NULL DEFAULT 'open';
ALTER TABLE contact_messages ADD COLUMN reply VARCHAR(2000) NULL;
ALTER TABLE contact_messages ADD COLUMN responded_at DATETIME NULL;
