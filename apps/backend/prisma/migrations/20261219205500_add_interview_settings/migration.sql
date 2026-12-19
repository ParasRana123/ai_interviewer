-- CreateEnum
CREATE TYPE "InterviewerStyle" AS ENUM ('FRIENDLY', 'REALISTIC', 'TOUGH');

-- AlterTable
ALTER TABLE "Interview"
ADD COLUMN "targetRole" TEXT,
ADD COLUMN "durationMinutes" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN "interviewerStyle" "InterviewerStyle" NOT NULL DEFAULT 'REALISTIC';
