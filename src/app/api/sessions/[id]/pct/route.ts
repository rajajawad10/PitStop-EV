import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serializeSession, sessionInclude } from "@/lib/session-dto";
import { emitSessionEvent } from "@/lib/socket-server";
import { waTemplate, type PctPoint } from "@/lib/utils";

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
  if (!(pct >= 0 && pct <= 100)) {
    return NextResponse.json(
      { error: "Select or type a % from 0 to 100." },
      { status: 400 }
    );
  }

  const existing = await prisma.chargingSession.findUnique({
    where: { id: params.id },
    include: { customer: true, charger: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (existing.status === "PAUSED" || existing.status === "PENDING") {
    return NextResponse.json(
      { error: "Cannot update % while pending or paused." },
      { status: 400 }
    );
  }

  const now = new Date();
  const history = [...((existing.pctHistory as PctPoint[]) || []), { pct, timestamp: now.toISOString() }];
  const isFull = pct >= 100;

  const opId = auth!.user.id;
  const updated = await prisma.chargingSession.update({
    where: { id: params.id },
    data: {
      currentPct: pct,
      pctHistory: history,
      status: isFull ? "FULL" : existing.status,
      pausedReason: isFull ? "NONE" : existing.pausedReason,
      lastHandledById: opId,
      startedById: existing.startedById || opId,
      messages: isFull
        ? {
            create: {
              sender: "OPERATOR",
              type: "FULL",
              text: waTemplate("full", {
                name: existing.customer.name,
                model: existing.customer.carModel,
                charger: existing.charger.code,
                pct,
              }),
            },
          }
        : undefined,
    },
    include: sessionInclude,
  });

  const serialized = serializeSession(updated);
  emitSessionEvent("session:updated", serialized);
  return NextResponse.json(serialized);
}
