import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/utils";
import { createDeviceToken } from "@/lib/session-token";
import { emitSessionEvent } from "@/lib/socket-server";
import { serializeSession, sessionInclude } from "@/lib/session-dto";
import { OPEN_STATUSES } from "@/lib/constants";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const dial = String(body.dial || "92");
    const local = String(body.local || "");
    const carModel = String(body.carModel || "").trim();
    const chargerCode = String(body.chargerCode || "").toUpperCase().trim();
    const plateNumber = body.plateNumber
      ? String(body.plateNumber).toUpperCase().trim()
      : null;

    if (!name) {
      return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
    }
    if (!carModel) {
      return NextResponse.json(
        { error: "Please select your car model." },
        { status: 400 }
      );
    }
    const phone = normalizePhone(dial, local);
    if (!phone) {
      return NextResponse.json(
        { error: "Please enter a valid WhatsApp number." },
        { status: 400 }
      );
    }
    if (!chargerCode) {
      return NextResponse.json({ error: "Charger is required." }, { status: 400 });
    }

    const charger = await prisma.charger.findUnique({ where: { code: chargerCode } });
    if (!charger) {
      return NextResponse.json({ error: "Charger not found." }, { status: 404 });
    }

    // Resume existing open session for this phone
    let customer = await prisma.customer.findUnique({ where: { phone } });
    if (customer) {
      const existing = await prisma.chargingSession.findFirst({
        where: {
          customerId: customer.id,
          status: { in: [...OPEN_STATUSES] },
        },
        include: sessionInclude,
      });
      if (existing) {
        const deviceToken = await createDeviceToken({
          sessionId: existing.id,
          customerId: customer.id,
        });
        await prisma.chargingSession.update({
          where: { id: existing.id },
          data: { deviceToken },
        });
        return NextResponse.json({
          session: serializeSession(existing),
          deviceToken,
          resumed: true,
        });
      }
    }

    const occupied = await prisma.chargingSession.findFirst({
      where: {
        chargerId: charger.id,
        status: { in: [...OPEN_STATUSES] },
      },
    });
    if (occupied) {
      return NextResponse.json(
        { error: `Charger ${chargerCode} already has a car.` },
        { status: 409 }
      );
    }

    if (customer) {
      customer = await prisma.customer.update({
        where: { id: customer.id },
        data: {
          name,
          carModel,
          plateNumber: plateNumber || customer.plateNumber,
          visitCount: { increment: 1 },
          tier:
            customer.visitCount + 1 >= 10
              ? "GOLD"
              : customer.visitCount + 1 >= 5
                ? "SILVER"
                : customer.tier,
        },
      });
    } else {
      customer = await prisma.customer.create({
        data: {
          phone,
          name,
          carModel,
          plateNumber,
          visitCount: 1,
          tier: "BRONZE",
        },
      });
    }

    const now = new Date();
    const session = await prisma.chargingSession.create({
      data: {
        customerId: customer.id,
        chargerId: charger.id,
        status: "PENDING",
        currentPct: 0,
        initialPct: 0,
        pctHistory: [{ pct: 0, timestamp: now.toISOString() }],
      },
      include: sessionInclude,
    });

    const deviceToken = await createDeviceToken({
      sessionId: session.id,
      customerId: customer.id,
    });

    await prisma.chargingSession.update({
      where: { id: session.id },
      data: { deviceToken },
    });
    await prisma.charger.update({
      where: { id: charger.id },
      data: { status: "OCCUPIED" },
    });

    const serialized = serializeSession({ ...session, deviceToken } as typeof session);
    emitSessionEvent("session:created", serialized);

    return NextResponse.json({ session: serialized, deviceToken, resumed: false });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Check-in failed." }, { status: 500 });
  }
}
