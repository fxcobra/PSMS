-- AlterTable
ALTER TABLE `Product` ADD COLUMN `inTransitAt` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `Product` ADD COLUMN `receivedAt` DATETIME(3) NULL;

-- Backfill (best-effort) for existing rows based on current status
UPDATE `Product`
SET `inTransitAt` = `updatedAt`
WHERE `status` = 'IN_TRANSIT' AND `inTransitAt` IS NULL;

UPDATE `Product`
SET `receivedAt` = `updatedAt`
WHERE `status` = 'GHANA_HUB' AND `receivedAt` IS NULL;

