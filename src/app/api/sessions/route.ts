import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OPEN_STATUSES } from "@/lib/constants";
import { serializeSession, sessionInclude } from "@/lib/session-dto";
import { normalizePhone } from "@/lib/utils";
import { emitSessionEvent } from "@/lib/socket-server";

export async function GET() {
  const sessions = await prisma.chargingSession.findMany({
    where: { status: { in: [...OPEN_STATUSES] } },
    include: sessionInclude,
    orderBy: { createdAt: "asc" },
  });

  const sorted = sessions
    .map(serializeSession)
    .sort((a, b) => a.charger.code.localeCompare(b.charger.code));

  return NextResponse.json(sorted);
}

/** Walk-in: operator creates an ACTIVE session */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!requireRole(session?.user?.role, ["OPERATOR", "ADMIN", "STATION_OWNER"])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const dial = String(body.dial || "92");
    const local = String(body.local || "");
    const carModel = String(body.carModel || "").trim();
    const chargerCode = String(body.chargerCode || "").toUpperCase().trim();
    const pct = Number(body.pct);

    if (!name) {
      return NextResponse.json({ error: "Please enter the customer name." }, { status: 400 });
    }
    const phone = normalizePhone(dial, local);
    if (!phone) {
      return NextResponse.json(
        { error: "Please enter a valid WhatsApp number." },
        { status: 400 }
      );
    }
    if (!carModel) {
      return NextResponse.json({ error: "Please select the car model." }, { status: 400 });
    }
    if (!chargerCode) {
      return NextResponse.json({ error: "Please select the charger." }, { status: 400 });
    }
    if (!(pct >= 0 && pct <= 99)) {
      return NextResponse.json(
        { error: "Please enter battery % (0 to 99)." },
        { status: 400 }
      );
    }

    const charger = await prisma.charger.findUnique({ where: { code: chargerCode } });
    if (!charger) {
      return NextResponse.json({ error: "Charger not found." }, { status: 404 });
    }

    const occupied = await prisma.chargingSession.findFirst({
      where: { chargerId: charger.id, status: { in: [...OPEN_STATUSES] } },
    });
    if (occupied) {
      return NextResponse.json(
        { error: `Charger ${chargerCode} already has a car.` },
        { status: 409 }
      );
    }

    let customer = await prisma.customer.findUnique({ where: { phone } });
    if (customer) {
      customer = await prisma.customer.update({
        where: { id: customer.id },
        data: {
          name,
          carModel,
          visitCount: { increment: 1 },
        },
      });
    } else {
      customer = await prisma.customer.create({
        data: { phone, name, carModel, visitCount: 1 },
      });
    }

    const now = new Date();
    const opId = session!.user.id;
    const created = await prisma.chargingSession.create({
      data: {
        customerId: customer.id,
        chargerId: charger.id,
        status: "ACTIVE",
        currentPct: pct,
        initialPct: pct,
        pctHistory: [{ pct, timestamp: now.toISOString() }],
        startedAt: now,
        startedById: opId,
        lastHandledById: opId,
      },
      include: sessionInclude,
    });

    await prisma.charger.update({
      where: { id: charger.id },
      data: { status: "OCCUPIED" },
    });

    const serialized = serializeSession(created);
    emitSessionEvent("session:created", serialized);
    return NextResponse.json(serialized);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Failed to create session." }, { status: 500 });
  }
}
