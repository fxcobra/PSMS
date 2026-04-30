-- Drop WhatsApp preorder + bot tables
DROP TABLE IF EXISTS `WhatsAppPreorderPayment`;
DROP TABLE IF EXISTS `WhatsAppPreorderOrderItem`;
DROP TABLE IF EXISTS `WhatsAppPreorderOrder`;
DROP TABLE IF EXISTS `WhatsAppPreorderProductImage`;
DROP TABLE IF EXISTS `WhatsAppPreorderProduct`;
DROP TABLE IF EXISTS `WhatsAppBotConfig`;
DROP TABLE IF EXISTS `WhatsAppMessageLog`;

-- Remove WhatsApp-related user fields (if present)
SET @__wa_col_exists := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'User'
    AND COLUMN_NAME = 'whatsAppOptIn'
);
SET @__wa_sql := IF(@__wa_col_exists > 0, 'ALTER TABLE `User` DROP COLUMN `whatsAppOptIn`', 'SELECT 1');
PREPARE __wa_stmt FROM @__wa_sql;
EXECUTE __wa_stmt;
DEALLOCATE PREPARE __wa_stmt;
