import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    /** Connection string of the throwaway PostgreSQL, read in tests with `inject("databaseUrl")`. */
    databaseUrl: string;
  }
}

let container: StartedPostgreSqlContainer | undefined;

/** Linux exposes the SELinux mode here: `1` when it is enforcing. Absent on other systems. */
const SELINUX_ENFORCE = "/sys/fs/selinux/enforce";

/**
 * With SELinux enforcing (e.g. Fedora), the Ryuk reaper container that cleans up after the tests
 * is denied access to the Docker socket and never starts. Testcontainers documents running it
 * privileged for that case; only do so where needed, and never override an explicit choice.
 */
function allowRyukUnderSelinux() {
  if (process.env.TESTCONTAINERS_RYUK_PRIVILEGED !== undefined) return;
  if (existsSync(SELINUX_ENFORCE) && readFileSync(SELINUX_ENFORCE, "utf8").trim() === "1") {
    process.env.TESTCONTAINERS_RYUK_PRIVILEGED = "true";
  }
}

/**
 * Starts one PostgreSQL for the whole integration run (same image as `docker/docker-compose.yml`)
 * and applies the Prisma migrations to it.
 */
export async function setup(project: TestProject) {
  allowRyukUnderSelinux();
  container = await new PostgreSqlContainer("postgres:alpine").start();
  const databaseUrl = container.getConnectionUri();

  migrate(databaseUrl);

  project.provide("databaseUrl", databaseUrl);
}

/**
 * Applies the Prisma migrations. Prisma's output is captured rather than printed, so it does not
 * interleave with the test report; it is only shown when the migration fails.
 */
function migrate(databaseUrl: string) {
  try {
    execFileSync("npx", ["prisma", "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch (error) {
    const { stdout = "", stderr = "" } = error as { stdout?: string; stderr?: string };
    throw new Error(`prisma migrate deploy failed:\n${stdout}${stderr}`, { cause: error });
  }
}

export async function teardown() {
  await container?.stop();
}
