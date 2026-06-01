-- Add apiKey column to devices table for ESP32 authentication
ALTER TABLE `devices` ADD COLUMN `apiKey` varchar(64) NOT NULL DEFAULT '' AFTER `deviceId`;

-- Backfill existing devices with a generated API key
UPDATE `devices` SET `apiKey` = CONCAT('pk_', REPLACE(UUID(), '-', '')) WHERE `apiKey` = '';

-- Now enforce uniqueness
ALTER TABLE `devices` MODIFY COLUMN `apiKey` varchar(64) NOT NULL;
ALTER TABLE `devices` ADD UNIQUE INDEX `devices_apiKey_unique` (`apiKey`);
CREATE INDEX `devices_apiKey_idx` ON `devices` (`apiKey`);
