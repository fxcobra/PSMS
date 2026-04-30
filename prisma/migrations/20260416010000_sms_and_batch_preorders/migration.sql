-- CreateTable
CREATE TABLE `BatchPreorderOrder` (
  `id` VARCHAR(191) NOT NULL,
  `code` VARCHAR(191) NOT NULL,
  `batchId` VARCHAR(191) NOT NULL,
  `customerName` VARCHAR(191) NOT NULL,
  `customerPhone` VARCHAR(191) NOT NULL,
  `status` ENUM('CREATED','IN_TRANSIT','RECEIVED','READY','DELIVERED','CANCELLED') NOT NULL DEFAULT 'CREATED',
  `note` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  UNIQUE INDEX `BatchPreorderOrder_code_key`(`code`),
  INDEX `BatchPreorderOrder_batchId_idx`(`batchId`),
  INDEX `BatchPreorderOrder_customerPhone_idx`(`customerPhone`),
  INDEX `BatchPreorderOrder_status_idx`(`status`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BatchPreorderItem` (
  `id` VARCHAR(191) NOT NULL,
  `orderId` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `quantity` INTEGER NOT NULL DEFAULT 1,
  `unitPrice` DOUBLE NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `BatchPreorderItem_orderId_idx`(`orderId`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SmsConfig` (
  `id` VARCHAR(191) NOT NULL,
  `isEnabled` BOOLEAN NOT NULL DEFAULT false,
  `provider` ENUM('SMS_NOTIFY_GHANA','HUBTEL','TWILIO','INFOBIP','ARKESEL') NOT NULL DEFAULT 'SMS_NOTIFY_GHANA',
  `apiKey` TEXT NULL,
  `senderId` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SmsTemplate` (
  `id` VARCHAR(191) NOT NULL,
  `key` VARCHAR(191) NOT NULL,
  `isEnabled` BOOLEAN NOT NULL DEFAULT true,
  `body` TEXT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  UNIQUE INDEX `SmsTemplate_key_key`(`key`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SmsLog` (
  `id` VARCHAR(191) NOT NULL,
  `to` VARCHAR(191) NOT NULL,
  `eventKey` VARCHAR(191) NULL,
  `provider` ENUM('SMS_NOTIFY_GHANA','HUBTEL','TWILIO','INFOBIP','ARKESEL') NULL,
  `status` ENUM('SENT','FAILED','SKIPPED') NOT NULL DEFAULT 'SKIPPED',
  `message` TEXT NOT NULL,
  `responseCode` VARCHAR(191) NULL,
  `responseBody` TEXT NULL,
  `error` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `SmsLog_to_idx`(`to`),
  INDEX `SmsLog_createdAt_idx`(`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `BatchPreorderOrder` ADD CONSTRAINT `BatchPreorderOrder_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `Batch`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BatchPreorderItem` ADD CONSTRAINT `BatchPreorderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `BatchPreorderOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

