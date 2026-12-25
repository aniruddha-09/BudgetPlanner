-- CreateTable
CREATE TABLE "MonthlyBriefing" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "insights" JSONB NOT NULL,
    "tip" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyBriefing_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyBriefing_userId_year_month_key" ON "MonthlyBriefing"("userId", "year", "month");

-- CreateIndex
CREATE INDEX "MonthlyBriefing_userId_year_month_idx" ON "MonthlyBriefing"("userId", "year", "month");

-- AddForeignKey
ALTER TABLE "MonthlyBriefing" ADD CONSTRAINT "MonthlyBriefing_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
