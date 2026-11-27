import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OPEN_STATUSES } from "@/lib/constants";
import { serializeSession, sessionInclude } from "@/lib/session-dto";
import { emitSessionEvent } from "@/lib/socket-server";
import { waTemplate } from "@/lib/utils";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await getServerSession(authOptions);
  if (!requireRole(auth?.user?.role, ["OPERATOR", "ADMIN", "STATION_OWNER"])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const newCode = String(body.chargerCode || "").toUpperCase().trim();
  if (!newCode) {
    return NextResponse.json(
      { error: "Select or type the new charger first." },
      { status: 400 }
    );
  }

  const existing = await prisma.chargingSession.findUnique({
    where: { id: params.id },
    include: { customer: true, charger: true },
  });
  if (!existing || existing.status === "CLOSED" || existing.status === "FULL") {
    return NextResponse.json({ error: "Cannot move this session." }, { status: 400 });
  }

  const target = await prisma.charger.findUnique({ where: { code: newCode } });
  if (!target) {
    return NextResponse.json({ error: "Charger not found." }, { status: 404 });
  }

  const occupied = await prisma.chargingSession.findFirst({
    where: {
      chargerId: target.id,
      status: { in: [...OPEN_STATUSES] },
      NOT: { id: params.id },
    },
  });
  if (occupied) {
    return NextResponse.json(
      { error: `Charger ${newCode} already has a car.` },
      { status: 409 }
    );
  }

  const oldCode = existing.charger.code;
  const text = waTemplate("moved", {
    model: existing.customer.carModel,
    charger: newCode,
    pct: existing.currentPct,
    fromCharger: oldCode,
    toCharger: newCode,
  });

  await prisma.$transaction([
    prisma.charger.update({
      where: { id: existing.chargerId },
      data: { status: "AVAILABLE" },
    }),
    prisma.charger.update({
      where: { id: target.id },
      data: { status: "OCCUPIED" },
    }),
  ]);

  const clearPause =
    existing.status !== "PENDING" && existing.pausedReason !== "CAR_ISSUE";

  const opId = auth!.user.id;
  const updated = await prisma.chargingSession.update({
    where: { id: params.id },
    data: {
      chargerId: target.id,
      status: clearPause && existing.status === "PAUSED" ? "ACTIVE" : existing.status,
      pausedReason: clearPause ? "NONE" : existing.pausedReason,
      lastHandledById: opId,
      startedById: existing.startedById || opId,
      messages:
        existing.status !== "PENDING"
          ? {
              create: {
                sender: "OPERATOR",
                type: "RESUME",
                text,
              },
            }
          : undefined,
    },
    include: sessionInclude,
  });

  const serialized = serializeSession(updated);
  emitSessionEvent("session:moved", serialized);
  emitSessionEvent("session:updated", serialized);
  return NextResponse.json(serialized);
}
