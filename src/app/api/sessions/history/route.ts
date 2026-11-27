import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

function rangeFromFilter(range: string): Date | null {
  const now = new Date();
  if (range === "today") {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  if (range === "7d") {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }
  return null;
}

function finalStatus(s: {
  status: string;
  isStopped: boolean;
  currentPct: number;
}): "COMPLETED" | "STOPPED" | "CLOSED" {
  if (s.isStopped) return "STOPPED";
  if (s.status === "FULL" || s.currentPct >= 100) return "COMPLETED";
  return "CLOSED";
}

export async function GET(req: Request) {
  const auth = await getServerSession(authOptions);
  if (!requireRole(auth?.user?.role, ["OPERATOR", "ADMIN", "STATION_OWNER"])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const range = searchParams.get("range") || "all";
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const pageSize = Math.min(
    100,
    Math.max(10, parseInt(searchParams.get("pageSize") || "50", 10))
  );
  const since = rangeFromFilter(range);

  const and: Prisma.ChargingSessionWhereInput[] = [
    {
      OR: [{ status: "CLOSED" }, { status: "FULL" }, { isStopped: true }],
    },
  ];

  if (since) {
    and.push({
      OR: [
        { endedAt: { gte: since } },
        { startedAt: { gte: since } },
        { AND: [{ endedAt: null }, { createdAt: { gte: since } }] },
      ],
    });
  }

  const sessions = await prisma.chargingSession.findMany({
    where: { AND: and },
    include: {
      customer: true,
      charger: true,
      startedBy: { select: { id: true, name: true, email: true } },
      lastHandledBy: { select: { id: true, name: true, email: true } },
      closedBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: [{ endedAt: "desc" }, { updatedAt: "desc" }],
  });

  const mapped = sessions.map((s) => {
    const operator = s.startedBy || s.closedBy || s.lastHandledBy;
    return {
      id: s.id,
      operator: operator
        ? { id: operator.id, name: operator.name, email: operator.email }
        : null,
      chargerCode: s.charger.code,
      carModel: s.customer.carModel,
      ownerName: s.customer.name,
      phone: s.customer.phone,
      initialPct: s.initialPct,
      finalPct: s.currentPct,
      finalStatus: finalStatus(s),
      startedAt: s.startedAt?.toISOString() ?? s.createdAt.toISOString(),
      endedAt: s.endedAt?.toISOString() ?? null,
    };
  });

  const filtered = q
    ? mapped.filter(
        (r) =>
          r.chargerCode.toLowerCase().includes(q) ||
          r.carModel.toLowerCase().includes(q) ||
          r.ownerName.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q) ||
          (r.operator?.name || "").toLowerCase().includes(q) ||
          (r.operator?.email || "").toLowerCase().includes(q) ||
          r.finalStatus.toLowerCase().includes(q)
      )
    : mapped;

  const byOp = new Map<
    string,
    {
      id: string;
      name: string;
      email: string;
      total: number;
      completed: number;
      stopped: number;
      closed: number;
    }
  >();

  for (const row of filtered) {
    const key = row.operator?.id || "__unassigned__";
    const cur = byOp.get(key) || {
      id: row.operator?.id || "",
      name: row.operator?.name || "Unassigned",
      email: row.operator?.email || "—",
      total: 0,
      completed: 0,
      stopped: 0,
      closed: 0,
    };
    cur.total += 1;
    if (row.finalStatus === "COMPLETED") cur.completed += 1;
    else if (row.finalStatus === "STOPPED") cur.stopped += 1;
    else cur.closed += 1;
    byOp.set(key, cur);
  }

  const operators = Array.from(byOp.values()).sort((a, b) => b.total - a.total);
  const total = filtered.length;
  const start = (page - 1) * pageSize;

  return NextResponse.json({
    range,
    operators,
    sessions: filtered.slice(start, start + pageSize),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}
