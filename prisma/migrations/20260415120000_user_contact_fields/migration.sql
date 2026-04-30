-- AlterTable
ALTER TABLE `User`
  ADD COLUMN `phone` VARCHAR(191) NULL,
  ADD COLUMN `whatsAppOptIn` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `deliveryAddress1` VARCHAR(191) NULL,
  ADD COLUMN `deliveryAddress2` VARCHAR(191) NULL,
  ADD COLUMN `deliveryCity` VARCHAR(191) NULL,
  ADD COLUMN `deliveryRegion` VARCHAR(191) NULL,
  ADD COLUMN `deliveryLandmark` VARCHAR(191) NULL,
  ADD COLUMN `deliveryInstructions` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `User_phone_key` ON `User`(`phone`);

-- AlterTable
ALTER TABLE `User` MODIFY `role` ENUM('MANAGER', 'AGENT', 'RIDER', 'SALES_BOY', 'CUSTOMER') NOT NULL DEFAULT 'CUSTOMER';
