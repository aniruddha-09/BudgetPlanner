import type { PoolConfig } from "pg";

export function getRuntimeDatabaseUrl() {
  return process.env.DATABASE_URL ?? process.env.POSTGRES_PRISMA_URL ?? null;
}

export function getMigrationDatabaseUrl() {
  return (
    process.env.DIRECT_URL ??
    process.env.POSTGRES_URL_NON_POOLING ??
    process.env.DATABASE_URL ??
    null
  );
}

export function getSeedDatabaseUrl() {
  return getMigrationDatabaseUrl() ?? process.env.POSTGRES_PRISMA_URL ?? null;
}

export function hasDatabaseUrl() {
  return Boolean(getSeedDatabaseUrl() ?? getRuntimeDatabaseUrl());
}

export function describeDatabaseEnv() {
  return {
    DATABASE_URL: Boolean(process.env.DATABASE_URL),
    DIRECT_URL: Boolean(process.env.DIRECT_URL),
    POSTGRES_PRISMA_URL: Boolean(process.env.POSTGRES_PRISMA_URL),
    POSTGRES_URL_NON_POOLING: Boolean(process.env.POSTGRES_URL_NON_POOLING),
  };
}

export function createPgPoolConfig(connectionString: string): PoolConfig {
  let parsed: URL;
  try {
    parsed = new URL(connectionString.replace(/^postgres:\/\//, "postgresql://"));
  } catch {
    return { connectionString };
  }

  const pooler =
    parsed.searchParams.get("pgbouncer") === "true" ||
    parsed.port === "6543" ||
    parsed.hostname.includes("pooler.supabase.com");

  parsed.searchParams.delete("pgbouncer");
  parsed.searchParams.delete("connection_limit");
  parsed.searchParams.delete("pool_timeout");

  const sslmode = parsed.searchParams.get("sslmode");
  parsed.searchParams.delete("sslmode");
  parsed.searchParams.delete("sslrootcert");
  parsed.searchParams.delete("sslcert");
  parsed.searchParams.delete("sslkey");
  parsed.searchParams.delete("uselibpqcompat");

  const localHost = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
  const needsSsl =
    sslmode === "require" ||
    sslmode === "prefer" ||
    sslmode === "verify-ca" ||
    sslmode === "verify-full" ||
    sslmode === "no-verify" ||
    (!localHost && sslmode !== "disable") ||
    parsed.hostname.includes("supabase") ||
    parsed.hostname.includes("neon.tech");

  return {
    connectionString: parsed.toString(),
    max: pooler ? 1 : 10,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  };
}
