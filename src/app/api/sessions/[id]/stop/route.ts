import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serializeSession, sessionInclude } from "@/lib/session-dto";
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
    include: { charger: true },
  });
  if (!existing || existing.status === "CLOSED") {
    return NextResponse.json({ error: "Session not available." }, { status: 400 });
  }

  const text = `Pitstop EV Club: Charging has been stopped at ${existing.currentPct}%. Thank you for using our services!`;

  const opId = auth!.user.id;
  const updated = await prisma.$transaction(async (tx) => {
    const session = await tx.chargingSession.update({
      where: { id: params.id },
      data: {
        status: "CLOSED",
        isStopped: true,
        pausedReason: "NONE",
        endedAt: new Date(),
        closedById: opId,
        lastHandledById: opId,
        startedById: existing.startedById || opId,
        messages: {
          create: {
            sender: "OPERATOR",
            type: "INFO",
            text,
          },
        },
      },
      include: sessionInclude,
    });
    await tx.charger.update({
      where: { id: existing.chargerId },
      data: { status: "AVAILABLE" },
    });
    return session;
  });

  const serialized = serializeSession(updated);
  emitSessionEvent("session:updated", serialized);
  emitSessionEvent("session:closed", { id: params.id });
  return NextResponse.json(serialized);
}
