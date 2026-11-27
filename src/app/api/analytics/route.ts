import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export async function GET(req: Request) {
  const auth = await getServerSession(authOptions);
  if (!requireRole(auth?.user?.role, ["STATION_OWNER", "ADMIN", "OPERATOR"])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").toLowerCase().trim();
  const stationFilter = searchParams.get("station");
  const isAdmin = auth!.user.role === "ADMIN";

  const stations = await prisma.station.findMany({
    include: { chargers: true },
    orderBy: { code: "asc" },
  });

  let allowedStationCodes: string[] | null = null;
  if (!isAdmin) {
    if (stationFilter) {
      allowedStationCodes = [stationFilter.toUpperCase()];
    } else if (auth!.user.stationId) {
      const st = stations.find((s) => s.id === auth!.user.stationId);
      allowedStationCodes = st ? [st.code] : [];
    }
  } else if (stationFilter) {
    allowedStationCodes = [stationFilter.toUpperCase()];
  }

  const customers = await prisma.customer.findMany({
    include: {
      sessions: {
        include: { charger: { include: { station: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: { visitCount: "desc" },
  });

  const filteredCustomers = customers
    .map((c) => {
      const visits = c.sessions.filter((s) => {
        const code = s.charger.station.code;
        if (allowedStationCodes && !allowedStationCodes.includes(code)) return false;
        return true;
      });
      if (!visits.length && allowedStationCodes) return null;
      const last = visits[0];
      return {
        id: c.id,
        phone: c.phone,
        name: c.name,
        carModel: c.carModel,
        plateNumber: c.plateNumber,
        tier: c.tier,
        visitCount: allowedStationCodes ? visits.length : c.visitCount,
        lastVisit: last
          ? {
              at: last.createdAt.toISOString(),
              charger: last.charger.code,
            }
          : null,
      };
    })
    .filter(Boolean)
    .filter((c) => {
      if (!c || !q) return true;
      return (
        c.phone.toLowerCase().includes(q) ||
        c.carModel.toLowerCase().includes(q) ||
        (c.plateNumber || "").toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (b!.visitCount || 0) - (a!.visitCount || 0));

  const allSessions = await prisma.chargingSession.findMany({
    include: { charger: { include: { station: true } }, customer: true },
  });

  const scopedSessions = allSessions.filter((s) => {
    if (!allowedStationCodes) return true;
    return allowedStationCodes.includes(s.charger.station.code);
  });

  const uniqueIds = new Set(scopedSessions.map((s) => s.customerId));
  const visitByCustomer = new Map<string, number>();
  scopedSessions.forEach((s) => {
    visitByCustomer.set(s.customerId, (visitByCustomer.get(s.customerId) || 0) + 1);
  });
  const repeatCustomers = Array.from(visitByCustomer.values()).filter((n) => n > 1).length;

  const stationBreakdown = stations.map((st) => {
    const stSessions = allSessions.filter((s) => s.charger.stationId === st.id);
    const cu = new Map<string, number>();
    stSessions.forEach((s) => cu.set(s.customerId, (cu.get(s.customerId) || 0) + 1));
    const activeChargers = st.chargers.filter((c) => c.status === "OCCUPIED").length;
    return {
      code: st.code,
      name: st.name,
      activeChargers,
      totalChargers: st.chargers.length,
      totalVisits: stSessions.length,
      uniqueCustomers: cu.size,
      repeatCustomers: Array.from(cu.values()).filter((n) => n > 1).length,
    };
  });

  return NextResponse.json({
    kpis: {
      totalVisits: scopedSessions.length,
      uniqueCustomers: uniqueIds.size,
      repeatCustomers,
      stations: stations.length,
    },
    stations: stations.map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
    })),
    stationBreakdown: isAdmin ? stationBreakdown : undefined,
    customers: filteredCustomers,
  });
}
