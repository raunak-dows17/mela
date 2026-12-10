import { createApp } from "./app";
import { env } from "./env";
import { prisma } from "./db";

const app = createApp();

if (env.NODE_ENV === "production" && env.MAIL_FROM.includes("resend.dev")) {
  console.warn(
    "MAIL_FROM uses the Resend test sender. Until a domain is verified, only the Resend account owner can receive confirmation emails.",
  );
}

const server = app.listen(env.PORT, () => {
  console.log(`api listening on http://localhost:${env.PORT}`);
});

async function shutdown() {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
