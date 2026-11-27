import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serializeSession, sessionInclude } from "@/lib/session-dto";
import { emitSessionEvent } from "@/lib/socket-server";
import type { PctPoint } from "@/lib/utils";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const auth = await getServerSession(authOptions);
  if (!requireRole(auth?.user?.role, ["OPERATOR", "ADMIN", "STATION_OWNER"])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const pct = Number(body.pct);
  if (!(pct >= 0 && pct <= 99)) {
    return NextResponse.json(
      { error: "Select or type the battery % (0 to 99) first." },
      { status: 400 }
    );
  }

  const existing = await prisma.chargingSession.findUnique({
    where: { id: params.id },
  });
  if (!existing || existing.status !== "PENDING") {
    return NextResponse.json({ error: "Session is not pending." }, { status: 400 });
  }

  const now = new Date();
  const history: PctPoint[] = [{ pct, timestamp: now.toISOString() }];

  const opId = auth!.user.id;
  const updated = await prisma.chargingSession.update({
    where: { id: params.id },
    data: {
      status: "ACTIVE",
      currentPct: pct,
      initialPct: pct,
      pctHistory: history,
      startedAt: now,
      startedById: opId,
      lastHandledById: opId,
    },
    include: sessionInclude,
  });

  const serialized = serializeSession(updated);
  emitSessionEvent("session:updated", serialized);
  return NextResponse.json(serialized);
}
