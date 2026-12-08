import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const url =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5433/mela_test";

export default async function setup() {
  execSync("npx prisma db push --force-reset --skip-generate", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url },
  });

  const prisma = new PrismaClient({ datasources: { db: { url } } });
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "registrations_event_email_unique"
    ON "Registration" ("eventId", lower("email"))
    WHERE "status" = 'CONFIRMED';
  `);
  await prisma.$disconnect();
}
