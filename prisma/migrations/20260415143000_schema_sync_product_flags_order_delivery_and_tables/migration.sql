-- AlterTable
ALTER TABLE `Product`
  ADD COLUMN `images` JSON NULL,
  ADD COLUMN `isActive` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `Order`
  ADD COLUMN `deliveryOptionId` VARCHAR(191) NULL,
  ADD COLUMN `deliveryFee` DOUBLE NOT NULL DEFAULT 0,
  ADD COLUMN `deliveryName` VARCHAR(191) NULL,
  ADD COLUMN `deliveryTimeframe` VARCHAR(191) NULL,
  ADD COLUMN `deliveryType` ENUM('PICKUP', 'DELIVERY') NULL;

-- CreateTable
CREATE TABLE `RolePolicy` (
  `id` VARCHAR(191) NOT NULL,
  `role` ENUM('MANAGER', 'AGENT', 'RIDER', 'SALES_BOY', 'CUSTOMER') NOT NULL,
  `allowedPrefixes` JSON NULL,
  `allowedNavHrefs` JSON NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `RolePolicy_role_key` (`role`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DeliveryOption` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `type` ENUM('PICKUP', 'DELIVERY') NOT NULL DEFAULT 'DELIVERY',
  `fee` DOUBLE NOT NULL DEFAULT 0,
  `feeMode` ENUM('PER_ORDER', 'PER_DEVICE') NOT NULL DEFAULT 'PER_ORDER',
  `timeframe` VARCHAR(191) NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `DeliveryOption_isActive_idx` (`isActive`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Warehouse` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `Warehouse_name_key` (`name`),
  INDEX `Warehouse_isActive_idx` (`isActive`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OrderItem` (
  `id` VARCHAR(191) NOT NULL,
  `orderId` VARCHAR(191) NOT NULL,
  `productId` VARCHAR(191) NOT NULL,
  `quantity` INTEGER NOT NULL DEFAULT 1,
  `unitPrice` DOUBLE NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `OrderItem_orderId_productId_key` (`orderId`, `productId`),
  INDEX `OrderItem_orderId_idx` (`orderId`),
  INDEX `OrderItem_productId_idx` (`productId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_deliveryOptionId_fkey`
  FOREIGN KEY (`deliveryOptionId`) REFERENCES `DeliveryOption`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_orderId_fkey`
  FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_productId_fkey`
  FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

