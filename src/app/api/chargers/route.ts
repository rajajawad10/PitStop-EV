import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OPEN_STATUSES } from "@/lib/constants";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const availableOnly = searchParams.get("available") === "1";
  const stationCode = searchParams.get("station")?.toUpperCase() || null;
  const stationId = searchParams.get("stationId") || null;

  const chargers = await prisma.charger.findMany({
    where: {
      ...(stationId ? { stationId } : {}),
      ...(stationCode ? { station: { code: stationCode } } : {}),
    },
    include: {
      station: true,
      sessions: {
        where: { status: { in: [...OPEN_STATUSES] } },
        take: 1,
      },
    },
    orderBy: { code: "asc" },
  });

  const mapped = chargers.map((c) => ({
    id: c.id,
    code: c.code,
    status: c.status,
    effectiveStatus: c.sessions.length ? "OCCUPIED" : c.status,
    stationId: c.stationId,
    stationCode: c.station.code,
    stationName: c.station.name,
    occupied: c.sessions.length > 0,
  }));

  return NextResponse.json(
    availableOnly
      ? mapped.filter((c) => !c.occupied && c.status === "AVAILABLE")
      : mapped
  );
}

/** Create a new charger (Admin / Station Owner) */
export async function POST(req: Request) {
  const auth = await getServerSession(authOptions);
  if (!requireRole(auth?.user?.role, ["ADMIN", "STATION_OWNER"])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  let code = String(body.code || "")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");
  const stationCode = String(body.stationCode || "").toUpperCase().trim();
  const stationIdBody = body.stationId ? String(body.stationId) : null;

  if (!code) {
    return NextResponse.json({ error: "Charger code is required." }, { status: 400 });
  }

  let station = stationIdBody
    ? await prisma.station.findUnique({ where: { id: stationIdBody } })
    : stationCode
      ? await prisma.station.findUnique({ where: { code: stationCode } })
      : null;

  if (!station && auth!.user.stationId && auth!.user.role === "STATION_OWNER") {
    station = await prisma.station.findUnique({ where: { id: auth!.user.stationId } });
  }

  if (!station) {
    return NextResponse.json({ error: "Station not found." }, { status: 404 });
  }

  if (auth!.user.role === "STATION_OWNER" && auth!.user.stationId) {
    if (station.id !== auth!.user.stationId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  // Auto-suggest next code if only station provided like PS01
  if (!code.includes("-")) {
    const existing = await prisma.charger.findMany({
      where: { stationId: station.id },
      select: { code: true },
    });
    const nums = existing
      .map((c) => {
        const m = c.code.match(/-C(\d+)$/i);
        return m ? parseInt(m[1], 10) : 0;
      })
      .filter((n) => n > 0);
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    code = `${station.code}-C${next}`;
  }

  if (!code.startsWith(station.code + "-")) {
    return NextResponse.json(
      { error: `Charger code must start with ${station.code}-` },
      { status: 400 }
    );
  }

  const dupe = await prisma.charger.findUnique({ where: { code } });
  if (dupe) {
    return NextResponse.json({ error: `Charger ${code} already exists.` }, { status: 409 });
  }

  const created = await prisma.charger.create({
    data: {
      code,
      stationId: station.id,
      status: "AVAILABLE",
    },
    include: { station: true },
  });

  return NextResponse.json(
    {
      id: created.id,
      code: created.code,
      status: created.status,
      stationId: created.stationId,
      stationCode: created.station.code,
      occupied: false,
      effectiveStatus: "AVAILABLE",
    },
    { status: 201 }
  );
}
