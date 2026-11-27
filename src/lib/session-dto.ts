import type {
  ChargingSession,
  Customer,
  Charger,
  SessionMessage,
  Station,
} from "@prisma/client";
import type { PctPoint } from "./utils";

export type SessionWithRelations = ChargingSession & {
  customer: Customer;
  charger: Charger & { station?: Station };
  messages: SessionMessage[];
};

export function serializeSession(s: SessionWithRelations) {
  return {
    id: s.id,
    status: s.status,
    isStopped: s.isStopped,
    currentPct: s.currentPct,
    initialPct: s.initialPct,
    pctHistory: (s.pctHistory as PctPoint[]) || [],
    pausedReason: s.pausedReason,
    startedAt: s.startedAt?.toISOString() ?? null,
    endedAt: s.endedAt?.toISOString() ?? null,
    updatedAt: s.updatedAt.toISOString(),
    createdAt: s.createdAt.toISOString(),
    customer: {
      id: s.customer.id,
      name: s.customer.name,
      phone: s.customer.phone,
      carModel: s.customer.carModel,
      plateNumber: s.customer.plateNumber,
      tier: s.customer.tier,
      visitCount: s.customer.visitCount,
    },
    charger: {
      id: s.charger.id,
      code: s.charger.code,
      status: s.charger.status,
      stationId: s.charger.stationId,
      stationCode: s.charger.station?.code ?? s.charger.code.split("-")[0],
    },
    messages: s.messages.map((m) => ({
      id: m.id,
      sender: m.sender,
      type: m.type,
      text: m.text,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export const sessionInclude = {
  customer: true,
  charger: { include: { station: true } },
  messages: { orderBy: { createdAt: "asc" as const } },
};
