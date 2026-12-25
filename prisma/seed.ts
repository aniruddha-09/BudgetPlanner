import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { DEFAULT_CATEGORIES } from "../src/lib/default-categories";
import { addMonths, parseISODate, toISODate } from "../src/lib/dates";
import { createPgPoolConfig, getSeedDatabaseUrl } from "../src/lib/db-url";

const connectionString = getSeedDatabaseUrl();
if (!connectionString) {
  throw new Error(
    "No database URL found. Set DATABASE_URL, DIRECT_URL, POSTGRES_URL_NON_POOLING, or POSTGRES_PRISMA_URL.",
  );
}

const adapter = new PrismaPg(createPgPoolConfig(connectionString));
const prisma = new PrismaClient({ adapter });

const DEMO_EMAIL = "demo@budgetplanner.app";
const DEMO_PASSWORD = "Demo@1234";

function iso(year: number, month: number, day: number) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });
  if (existing) {
    console.log(`Demo user ${DEMO_EMAIL} already exists; skipping seed.`);
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const user = await prisma.user.create({
    data: {
      name: "Demo User",
      email: DEMO_EMAIL,
      passwordHash,
    },
  });

  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((category) => ({
      ...category,
      userId: user.id,
      isDefault: true,
    })),
  });

  const categories = await prisma.category.findMany({ where: { userId: user.id } });
  const byName = Object.fromEntries(categories.map((category) => [category.name, category]));

  const now = new Date();
  const months = [2, 1, 0].map((offset) =>
    addMonths({ year: now.getFullYear(), month: now.getMonth() + 1 }, -offset),
  );

  const rows: {
    userId: string;
    categoryId: string;
    type: "INCOME" | "EXPENSE";
    amount: number;
    date: Date;
    note: string;
  }[] = [];

  for (const [index, month] of months.entries()) {
    const salaryBump = index * 1500;
    rows.push(
      {
        userId: user.id,
        categoryId: byName.Salary.id,
        type: "INCOME",
        amount: 85000 + salaryBump,
        date: parseISODate(iso(month.year, month.month, 1)),
        note: "Monthly salary",
      },
      {
        userId: user.id,
        categoryId: byName.Freelance.id,
        type: "INCOME",
        amount: 12000 + index * 500,
        date: parseISODate(iso(month.year, month.month, 18)),
        note: "Weekend consulting",
      },
      {
        userId: user.id,
        categoryId: byName.Housing.id,
        type: "EXPENSE",
        amount: 22000,
        date: parseISODate(iso(month.year, month.month, 3)),
        note: "Apartment rent",
      },
      {
        userId: user.id,
        categoryId: byName.Utilities.id,
        type: "EXPENSE",
        amount: 2450 + index * 80,
        date: parseISODate(iso(month.year, month.month, 8)),
        note: "Electricity and internet",
      },
      {
        userId: user.id,
        categoryId: byName.Groceries.id,
        type: "EXPENSE",
        amount: 3180,
        date: parseISODate(iso(month.year, month.month, 6)),
        note: "BigBasket weekly order",
      },
      {
        userId: user.id,
        categoryId: byName.Groceries.id,
        type: "EXPENSE",
        amount: 2760,
        date: parseISODate(iso(month.year, month.month, 13)),
        note: "Local kirana and vegetables",
      },
      {
        userId: user.id,
        categoryId: byName.Groceries.id,
        type: "EXPENSE",
        amount: 2940,
        date: parseISODate(iso(month.year, month.month, 21)),
        note: "Monthly staples",
      },
      {
        userId: user.id,
        categoryId: byName.Transport.id,
        type: "EXPENSE",
        amount: 1850,
        date: parseISODate(iso(month.year, month.month, 4)),
        note: "Metro card recharge",
      },
      {
        userId: user.id,
        categoryId: byName.Transport.id,
        type: "EXPENSE",
        amount: 920,
        date: parseISODate(iso(month.year, month.month, 16)),
        note: "Cab to airport",
      },
      {
        userId: user.id,
        categoryId: byName.Dining.id,
        type: "EXPENSE",
        amount: 1450,
        date: parseISODate(iso(month.year, month.month, 9)),
        note: "Dinner with friends",
      },
      {
        userId: user.id,
        categoryId: byName.Dining.id,
        type: "EXPENSE",
        amount: 680,
        date: parseISODate(iso(month.year, month.month, 22)),
        note: "Office lunch",
      },
      {
        userId: user.id,
        categoryId: byName.Healthcare.id,
        type: "EXPENSE",
        amount: 799,
        date: parseISODate(iso(month.year, month.month, 11)),
        note: "Pharmacy",
      },
      {
        userId: user.id,
        categoryId: byName.Shopping.id,
        type: "EXPENSE",
        amount: 2499 + index * 200,
        date: parseISODate(iso(month.year, month.month, 14)),
        note: "Household items",
      },
      {
        userId: user.id,
        categoryId: byName.Entertainment.id,
        type: "EXPENSE",
        amount: 649,
        date: parseISODate(iso(month.year, month.month, 5)),
        note: "Streaming subscription",
      },
      {
        userId: user.id,
        categoryId: byName.Education.id,
        type: "EXPENSE",
        amount: 1999,
        date: parseISODate(iso(month.year, month.month, 19)),
        note: "Online course",
      },
    );
  }

  const current = months[2];
  const start = months[0];
  const recurring = await Promise.all([
    prisma.recurringTransaction.create({
      data: {
        userId: user.id,
        categoryId: byName.Salary.id,
        type: "INCOME",
        amount: 85000,
        note: "Monthly salary",
        frequency: "MONTHLY",
        startDate: parseISODate(iso(start.year, start.month, 1)),
        lastMaterializedOn: parseISODate(iso(current.year, current.month, 1)),
      },
    }),
    prisma.recurringTransaction.create({
      data: {
        userId: user.id,
        categoryId: byName.Housing.id,
        type: "EXPENSE",
        amount: 22000,
        note: "Apartment rent",
        frequency: "MONTHLY",
        startDate: parseISODate(iso(start.year, start.month, 3)),
        lastMaterializedOn: parseISODate(iso(current.year, current.month, 3)),
      },
    }),
    prisma.recurringTransaction.create({
      data: {
        userId: user.id,
        categoryId: byName.Entertainment.id,
        type: "EXPENSE",
        amount: 649,
        note: "Streaming subscription",
        frequency: "MONTHLY",
        startDate: parseISODate(iso(start.year, start.month, 5)),
        lastMaterializedOn: parseISODate(iso(current.year, current.month, 5)),
      },
    }),
  ]);

  const recurringByNote = {
    "Monthly salary": recurring[0].id,
    "Apartment rent": recurring[1].id,
    "Streaming subscription": recurring[2].id,
  };

  await prisma.transaction.createMany({
    data: rows.map((row) => ({
      ...row,
      recurringId: recurringByNote[row.note as keyof typeof recurringByNote],
    })),
  });

  await prisma.budget.createMany({
    data: [
      { userId: user.id, categoryId: byName.Housing.id, year: current.year, month: current.month, amount: 23000 },
      { userId: user.id, categoryId: byName.Groceries.id, year: current.year, month: current.month, amount: 8000 },
      { userId: user.id, categoryId: byName.Transport.id, year: current.year, month: current.month, amount: 4000 },
      { userId: user.id, categoryId: byName.Dining.id, year: current.year, month: current.month, amount: 2500 },
      { userId: user.id, categoryId: byName.Utilities.id, year: current.year, month: current.month, amount: 3000 },
      { userId: user.id, categoryId: byName.Shopping.id, year: current.year, month: current.month, amount: 3000 },
      { userId: user.id, categoryId: byName.Entertainment.id, year: current.year, month: current.month, amount: 1500 },
    ],
  });

  console.log(`Seeded ${DEMO_EMAIL} with data from ${toISODate(parseISODate(iso(start.year, start.month, 1)))}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
