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
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const opId = auth!.user.id;
  await prisma.$transaction([
    prisma.chargingSession.update({
      where: { id: params.id },
      data: {
        status: "CLOSED",
        endedAt: new Date(),
        closedById: opId,
        lastHandledById: opId,
        startedById: existing.startedById || opId,
      },
    }),
    prisma.charger.update({
      where: { id: existing.chargerId },
      data: { status: "AVAILABLE" },
    }),
  ]);

  emitSessionEvent("session:closed", { id: params.id });
  return NextResponse.json({ ok: true });
}
