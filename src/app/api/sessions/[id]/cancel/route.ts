import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { emitSessionEvent } from "@/lib/socket-server";

export async function POST(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await getServerSession(authOptions);
  if (!requireRole(auth?.user?.role, ["OPERATOR", "ADMIN", "STATION_OWNER"])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await prisma.chargingSession.findUnique({
    where: { id: params.id },
  });
  if (!existing || existing.status !== "PENDING") {
    return NextResponse.json({ error: "Only pending sessions can be cancelled." }, { status: 400 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.chargingSession.update({
      where: { id: params.id },
      data: { status: "CLOSED", endedAt: new Date() },
    });
    await tx.charger.update({
      where: { id: existing.chargerId },
      data: { status: "AVAILABLE" },
    });
    const customer = await tx.customer.findUnique({
      where: { id: existing.customerId },
    });
    if (customer) {
      const nextCount = Math.max(0, customer.visitCount - 1);
      if (nextCount === 0) {
        await tx.customer.delete({ where: { id: customer.id } });
      } else {
        await tx.customer.update({
          where: { id: customer.id },
          data: { visitCount: nextCount },
        });
      }
    }
  });

  emitSessionEvent("session:closed", { id: params.id });
  return NextResponse.json({ ok: true });
}
