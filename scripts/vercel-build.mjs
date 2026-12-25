import "dotenv/config";
import { spawnSync } from "node:child_process";

function present(name) {
  return Boolean(process.env[name]);
}

function logEnv() {
  console.log("BudgetPlanner Vercel build");
  console.log(
    JSON.stringify(
      {
        DATABASE_URL: present("DATABASE_URL"),
        DIRECT_URL: present("DIRECT_URL"),
        POSTGRES_PRISMA_URL: present("POSTGRES_PRISMA_URL"),
        POSTGRES_URL_NON_POOLING: present("POSTGRES_URL_NON_POOLING"),
        AUTH_SECRET: present("AUTH_SECRET"),
      },
      null,
      2,
    ),
  );
}

function run(command, args) {
  console.log(`> ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, {
    stdio: "inherit",
    env: process.env,
    shell: false,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function migrationUrl() {
  return (
    process.env.DIRECT_URL ??
    process.env.POSTGRES_URL_NON_POOLING ??
    process.env.DATABASE_URL ??
    null
  );
}

function seedUrl() {
  return migrationUrl() ?? process.env.POSTGRES_PRISMA_URL ?? null;
}

logEnv();
run("npx", ["prisma", "generate"]);

const migrateUrl = migrationUrl();
const databaseUrl = seedUrl();

if (!databaseUrl) {
  console.log(
    "No database URL found (DATABASE_URL, DIRECT_URL, POSTGRES_PRISMA_URL, POSTGRES_URL_NON_POOLING). Skipping migrate and seed.",
  );
} else {
  if (!migrateUrl) {
    console.log(
      "No direct database URL found (DIRECT_URL, POSTGRES_URL_NON_POOLING, DATABASE_URL). Skipping prisma migrate deploy.",
    );
  } else {
    console.log("Running prisma migrate deploy against the direct database URL.");
    run("npx", ["prisma", "migrate", "deploy"]);
  }

  console.log("Running idempotent demo seed.");
  run("npx", ["tsx", "prisma/seed.ts"]);
}

run("npx", ["next", "build"]);
