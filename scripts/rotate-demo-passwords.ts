import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const NEW_PASSWORD = "PitstopEV!2026";

async function main() {
  const passwordHash = await bcrypt.hash(NEW_PASSWORD, 10);
  const emails = ["admin@pitstop.ev", "owner@pitstop.ev", "operator@pitstop.ev"];
  const result = await prisma.user.updateMany({
    where: { email: { in: emails } },
    data: { passwordHash },
  });
  console.log(`Updated ${result.count} users to new demo password.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
