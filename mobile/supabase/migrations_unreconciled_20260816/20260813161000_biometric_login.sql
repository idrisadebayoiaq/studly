-- Fingerprint login: skip password on login screen when enabled with app lock

ALTER TABLE security_settings
  ADD COLUMN IF NOT EXISTS biometric_login_enabled boolean NOT NULL DEFAULT false;
