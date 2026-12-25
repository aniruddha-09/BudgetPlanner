import { afterEach, describe, expect, it } from "vitest";
import {
  createPgPoolConfig,
  getMigrationDatabaseUrl,
  getRuntimeDatabaseUrl,
  getSeedDatabaseUrl,
} from "@/lib/db-url";

const ORIGINAL = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL };
});

describe("database URL resolution", () => {
  it("prefers DATABASE_URL at runtime and falls back to POSTGRES_PRISMA_URL", () => {
    process.env.DATABASE_URL = "postgresql://local/db";
    process.env.POSTGRES_PRISMA_URL = "postgresql://pooled/db";
    expect(getRuntimeDatabaseUrl()).toBe("postgresql://local/db");

    delete process.env.DATABASE_URL;
    expect(getRuntimeDatabaseUrl()).toBe("postgresql://pooled/db");
  });

  it("uses a direct URL for migrations", () => {
    delete process.env.DIRECT_URL;
    delete process.env.POSTGRES_URL_NON_POOLING;
    process.env.DATABASE_URL = "postgresql://local/db";
    process.env.POSTGRES_PRISMA_URL = "postgresql://pooled/db";
    expect(getMigrationDatabaseUrl()).toBe("postgresql://local/db");

    process.env.POSTGRES_URL_NON_POOLING = "postgresql://direct/db";
    expect(getMigrationDatabaseUrl()).toBe("postgresql://direct/db");

    process.env.DIRECT_URL = "postgresql://explicit-direct/db";
    expect(getMigrationDatabaseUrl()).toBe("postgresql://explicit-direct/db");
  });

  it("lets the seed fall back to the pooled URL when no direct URL exists", () => {
    delete process.env.DIRECT_URL;
    delete process.env.POSTGRES_URL_NON_POOLING;
    delete process.env.DATABASE_URL;
    process.env.POSTGRES_PRISMA_URL = "postgresql://pooled/db";
    expect(getSeedDatabaseUrl()).toBe("postgresql://pooled/db");
  });
});

describe("createPgPoolConfig", () => {
  it("keeps local connections without SSL", () => {
    const config = createPgPoolConfig("postgresql://budget:budget@localhost:5432/budgetplanner");
    expect(config.ssl).toBeUndefined();
    expect(config.max).toBe(10);
  });

  it("enables SSL and a small pool for the Supabase pooler", () => {
    const config = createPgPoolConfig(
      "postgresql://user:pass@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1&sslmode=require",
    );
    expect(config.ssl).toEqual({ rejectUnauthorized: false });
    expect(config.max).toBe(1);
    expect(config.connectionString).not.toContain("pgbouncer=true");
    expect(config.connectionString).not.toContain("sslmode=");
  });
});
