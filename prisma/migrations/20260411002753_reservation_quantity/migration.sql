/*
  Warnings:

  - A unique constraint covering the columns `[productId,customerId]` on the table `Reservation` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
ALTER TABLE `reservation` ADD COLUMN `quantity` INTEGER NOT NULL DEFAULT 1;

-- Ensure FK index remains after dropping the old unique index
CREATE INDEX `Reservation_productId_idx` ON `reservation`(`productId`);

DROP INDEX `Reservation_productId_key` ON `reservation`;

-- CreateIndex
CREATE UNIQUE INDEX `Reservation_productId_customerId_key` ON `reservation`(`productId`, `customerId`);
