-- CreateEnum
CREATE TYPE "ProfileRole" AS ENUM ('SDE', 'ML', 'DATA_ENGINEER');

-- DropIndex
DROP INDEX "Profile_userId_key";

-- AlterTable
ALTER TABLE "Profile" ADD COLUMN "role" "ProfileRole" NOT NULL DEFAULT 'SDE';

-- CreateIndex
CREATE UNIQUE INDEX "Profile_userId_role_key" ON "Profile"("userId", "role");
