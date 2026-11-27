import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OPEN_STATUSES } from "@/lib/constants";

export async function GET(
  _req: Request,
  { params }: { params: { code: string } }
) {
  const code = decodeURIComponent(params.code).toUpperCase().replace(/[^A-Z0-9-]/g, "");
  const charger = await prisma.charger.findUnique({
    where: { code },
    include: {
      station: true,
      sessions: {
        where: { status: { in: [...OPEN_STATUSES] } },
        take: 1,
        select: { id: true, status: true },
      },
    },
  });
  if (!charger) {
    return NextResponse.json({ error: "Charger not found" }, { status: 404 });
  }

  const open = charger.sessions[0] || null;
  return NextResponse.json({
    id: charger.id,
    code: charger.code,
    status: charger.status,
    effectiveStatus: open ? "OCCUPIED" : charger.status,
    occupied: !!open,
    openSessionId: open?.id ?? null,
    stationId: charger.stationId,
    stationCode: charger.station.code,
    stationName: charger.station.name,
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: { code: string } }
) {
  const auth = await getServerSession(authOptions);
  if (!requireRole(auth?.user?.role, ["ADMIN", "STATION_OWNER"])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const code = decodeURIComponent(params.code).toUpperCase();
  const body = await req.json();
  const status = String(body.status || "").toUpperCase();

  if (!["AVAILABLE", "OFFLINE", "OCCUPIED"].includes(status)) {
    return NextResponse.json(
      { error: "Status must be AVAILABLE, OFFLINE, or OCCUPIED." },
      { status: 400 }
    );
  }

  // Owners may only toggle AVAILABLE <-> OFFLINE (OCCUPIED is session-driven)
  const nextStatus = status === "OCCUPIED" ? "AVAILABLE" : status;
  if (!["AVAILABLE", "OFFLINE"].includes(nextStatus)) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  const existing = await prisma.charger.findUnique({
    where: { code },
    include: { station: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Charger not found" }, { status: 404 });
  }

  if (auth!.user.role === "STATION_OWNER" && auth!.user.stationId) {
    if (existing.stationId !== auth!.user.stationId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  const open = await prisma.chargingSession.findFirst({
    where: {
      chargerId: existing.id,
      status: { in: [...OPEN_STATUSES] },
    },
  });
  if (open && nextStatus === "OFFLINE") {
    return NextResponse.json(
      { error: "Cannot set OFFLINE while a session is open on this charger." },
      { status: 409 }
    );
  }

  const updated = await prisma.charger.update({
    where: { id: existing.id },
    data: { status: nextStatus as "AVAILABLE" | "OFFLINE" },
    include: { station: true },
  });

  return NextResponse.json({
    id: updated.id,
    code: updated.code,
    status: updated.status,
    stationId: updated.stationId,
    stationCode: updated.station.code,
  });
}
