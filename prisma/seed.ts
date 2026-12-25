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
export const DEMO_SEED_VERSION = 3;

function iso(year: number, month: number, day: number) {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}

function vary(base: number, monthIndex: number, swing: number) {
  const wave = Math.sin((monthIndex + 1) * 0.9) * swing;
  return Math.round((base + wave) * 100) / 100;
}

async function wipeDemoUserData(userId: string) {
  await prisma.transaction.deleteMany({ where: { userId } });
  await prisma.budget.deleteMany({ where: { userId } });
  await prisma.recurringTransaction.deleteMany({ where: { userId } });
  await prisma.monthlyBriefing.deleteMany({ where: { userId } });
  await prisma.category.deleteMany({ where: { userId } });
}

async function seedDemoData(userId: string) {
  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((category) => ({
      ...category,
      userId,
      isDefault: true,
    })),
  });

  const categories = await prisma.category.findMany({ where: { userId } });
  const byName = Object.fromEntries(categories.map((category) => [category.name, category]));

  const now = new Date();
  const months = Array.from({ length: 12 }, (_, index) =>
    addMonths({ year: now.getFullYear(), month: now.getMonth() + 1 }, index - 11),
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
    const festive = month.month === 10 || month.month === 11 || month.month === 12;
    rows.push(
      {
        userId,
        categoryId: byName.Salary.id,
        type: "INCOME",
        amount: 85000 + Math.min(index, 8) * 500,
        date: parseISODate(iso(month.year, month.month, 1)),
        note: "Acme Payroll · Monthly salary",
      },
      {
        userId,
        categoryId: byName.Freelance.id,
        type: "INCOME",
        amount: vary(11000, index, 1800),
        date: parseISODate(iso(month.year, month.month, 18)),
        note: "Studio North · Weekend consulting",
      },
      {
        userId,
        categoryId: byName.Housing.id,
        type: "EXPENSE",
        amount: 22000,
        date: parseISODate(iso(month.year, month.month, 3)),
        note: "NoBroker · Apartment rent",
      },
      {
        userId,
        categoryId: byName.Utilities.id,
        type: "EXPENSE",
        amount: vary(2480, index, 220),
        date: parseISODate(iso(month.year, month.month, 8)),
        note: "Tata Power · Electricity and internet",
      },
      {
        userId,
        categoryId: byName.Groceries.id,
        type: "EXPENSE",
        amount: vary(3180, index, 260),
        date: parseISODate(iso(month.year, month.month, 6)),
        note: "BigBasket · Weekly order",
      },
      {
        userId,
        categoryId: byName.Groceries.id,
        type: "EXPENSE",
        amount: vary(2760, index, 180),
        date: parseISODate(iso(month.year, month.month, 13)),
        note: "Nature's Basket · Kirana and vegetables",
      },
      {
        userId,
        categoryId: byName.Groceries.id,
        type: "EXPENSE",
        amount: vary(2940, index, 210),
        date: parseISODate(iso(month.year, month.month, 21)),
        note: "DMart · Monthly staples",
      },
      {
        userId,
        categoryId: byName.Transport.id,
        type: "EXPENSE",
        amount: 1850,
        date: parseISODate(iso(month.year, month.month, 4)),
        note: "DMRC · Metro card recharge",
      },
      {
        userId,
        categoryId: byName.Transport.id,
        type: "EXPENSE",
        amount: vary(780, index, 160),
        date: parseISODate(iso(month.year, month.month, 16)),
        note: "Uber · Cab rides",
      },
      {
        userId,
        categoryId: byName.Dining.id,
        type: "EXPENSE",
        amount: vary(festive ? 2100 : 1450, index, 240),
        date: parseISODate(iso(month.year, month.month, 9)),
        note: "Farzi Cafe · Dinner with friends",
      },
      {
        userId,
        categoryId: byName.Dining.id,
        type: "EXPENSE",
        amount: vary(680, index, 90),
        date: parseISODate(iso(month.year, month.month, 22)),
        note: "Blue Tokai · Office lunch",
      },
      {
        userId,
        categoryId: byName.Healthcare.id,
        type: "EXPENSE",
        amount: vary(799, index, 120),
        date: parseISODate(iso(month.year, month.month, 11)),
        note: "Apollo Pharmacy · Medicines",
      },
      {
        userId,
        categoryId: byName.Shopping.id,
        type: "EXPENSE",
        amount: vary(festive ? 4200 : 2499, index, 350),
        date: parseISODate(iso(month.year, month.month, 14)),
        note: "Myntra · Household and apparel",
      },
      {
        userId,
        categoryId: byName.Entertainment.id,
        type: "EXPENSE",
        amount: 649,
        date: parseISODate(iso(month.year, month.month, 5)),
        note: "Netflix · Streaming subscription",
      },
      {
        userId,
        categoryId: byName.Entertainment.id,
        type: "EXPENSE",
        amount: vary(festive ? 1800 : 899, index, 200),
        date: parseISODate(iso(month.year, month.month, 24)),
        note: "BookMyShow · Movies and events",
      },
      {
        userId,
        categoryId: byName.Education.id,
        type: "EXPENSE",
        amount: 1999,
        date: parseISODate(iso(month.year, month.month, 19)),
        note: "Coursera · Online course",
      },
    );
  }

  const current = months[months.length - 1];
  const start = months[0];

  const groceriesThisMonth = rows
    .filter(
      (row) =>
        row.categoryId === byName.Groceries.id &&
        row.date >= parseISODate(iso(current.year, current.month, 1)),
    )
    .reduce((sum, row) => sum + row.amount, 0);
  if (groceriesThisMonth <= 8000) {
    rows.push({
      userId,
      categoryId: byName.Groceries.id,
      type: "EXPENSE",
      amount: 8000 - groceriesThisMonth + 880,
      date: parseISODate(iso(current.year, current.month, 26)),
      note: "BigBasket · Top-up order",
    });
  }

  const recurring = await Promise.all([
    prisma.recurringTransaction.create({
      data: {
        userId,
        categoryId: byName.Salary.id,
        type: "INCOME",
        amount: 89000,
        note: "Acme Payroll · Monthly salary",
        frequency: "MONTHLY",
        startDate: parseISODate(iso(start.year, start.month, 1)),
        lastMaterializedOn: parseISODate(iso(current.year, current.month, 1)),
      },
    }),
    prisma.recurringTransaction.create({
      data: {
        userId,
        categoryId: byName.Housing.id,
        type: "EXPENSE",
        amount: 22000,
        note: "NoBroker · Apartment rent",
        frequency: "MONTHLY",
        startDate: parseISODate(iso(start.year, start.month, 3)),
        lastMaterializedOn: parseISODate(iso(current.year, current.month, 3)),
      },
    }),
    prisma.recurringTransaction.create({
      data: {
        userId,
        categoryId: byName.Entertainment.id,
        type: "EXPENSE",
        amount: 649,
        note: "Netflix · Streaming subscription",
        frequency: "MONTHLY",
        startDate: parseISODate(iso(start.year, start.month, 5)),
        lastMaterializedOn: parseISODate(iso(current.year, current.month, 5)),
      },
    }),
  ]);

  const recurringByNote: Record<string, string> = {
    "Acme Payroll · Monthly salary": recurring[0].id,
    "NoBroker · Apartment rent": recurring[1].id,
    "Netflix · Streaming subscription": recurring[2].id,
  };

  await prisma.transaction.createMany({
    data: rows.map((row) => ({
      ...row,
      recurringId: recurringByNote[row.note],
    })),
  });

  const budgetCategories = [
    ["Housing", 23000],
    ["Groceries", 8000],
    ["Transport", 4000],
    ["Dining", 4500],
    ["Utilities", 3200],
    ["Shopping", 3500],
    ["Entertainment", 2500],
    ["Healthcare", 2000],
    ["Education", 2500],
  ] as const;

  await prisma.budget.createMany({
    data: months.flatMap((month) =>
      budgetCategories.map(([name, amount]) => ({
        userId,
        categoryId: byName[name].id,
        year: month.year,
        month: month.month,
        amount,
      })),
    ),
  });

  await prisma.user.update({
    where: { id: userId },
    data: {
      demoSeedVersion: DEMO_SEED_VERSION,
      currency: "INR",
      savingsGoalPercent: 20,
      onboardingCompleted: true,
    },
  });

  console.log(
    `Seeded ${DEMO_EMAIL} v${DEMO_SEED_VERSION} with data from ${toISODate(parseISODate(iso(start.year, start.month, 1)))}`,
  );
}

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: DEMO_EMAIL } });

  if (existing && existing.demoSeedVersion >= DEMO_SEED_VERSION) {
    console.log(`Demo user ${DEMO_EMAIL} already has seed v${existing.demoSeedVersion}; skipping.`);
    return;
  }

  if (existing) {
    console.log(`Refreshing demo user ${DEMO_EMAIL} to seed v${DEMO_SEED_VERSION}.`);
    await wipeDemoUserData(existing.id);
    await seedDemoData(existing.id);
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const user = await prisma.user.create({
    data: {
      name: "Demo User",
      email: DEMO_EMAIL,
      passwordHash,
      currency: "INR",
      savingsGoalPercent: 20,
      onboardingCompleted: true,
    },
  });
  await seedDemoData(user.id);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
