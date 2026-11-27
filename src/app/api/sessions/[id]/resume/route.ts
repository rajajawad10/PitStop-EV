import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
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

  const body = await req.json().catch(() => ({}));
  const existing = await prisma.chargingSession.findUnique({
    where: { id: params.id },
    include: { customer: true, charger: true },
  });
  if (!existing || existing.status !== "PAUSED") {
    return NextResponse.json({ error: "Session is not paused." }, { status: 400 });
  }

  const text =
    String(body.text || "").trim() ||
    waTemplate("resume", {
      model: existing.customer.carModel,
      charger: existing.charger.code,
      pct: existing.currentPct,
    });

  const opId = auth!.user.id;
  const updated = await prisma.chargingSession.update({
    where: { id: params.id },
    data: {
      status: "ACTIVE",
      pausedReason: "NONE",
      lastHandledById: opId,
      startedById: existing.startedById || opId,
      messages: {
        create: { sender: "OPERATOR", type: "RESUME", text },
      },
    },
    include: sessionInclude,
  });

  const serialized = serializeSession(updated);
  emitSessionEvent("session:updated", serialized);
  return NextResponse.json({ session: serialized, waText: text });
}
