-- CreateTable
CREATE TABLE `AppConfig` (
  `id` VARCHAR(191) NOT NULL,
  `storefrontOrderMode` ENUM('ONLINE','CALL','DISABLED') NOT NULL DEFAULT 'ONLINE',
  `callToOrderDetails` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

