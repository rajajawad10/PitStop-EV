import { PrismaClient, CustomerTier, SessionStatus, PausedReason } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  await prisma.sessionMessage.deleteMany();
  await prisma.chargingSession.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.charger.deleteMany();
  await prisma.station.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("PitstopEV!2026", 10);

  const admin = await prisma.user.create({
    data: {
      name: "Admin",
      email: "admin@pitstop.ev",
      passwordHash,
      role: "ADMIN",
    },
  });

  const stations = await Promise.all(
    [
      { code: "PS01", name: "Pitstop F-7", location: "Islamabad F-7 Markaz" },
      { code: "PS02", name: "Pitstop Blue Area", location: "Islamabad Blue Area" },
      { code: "PS03", name: "Pitstop DHA", location: "Lahore DHA Phase 5" },
    ].map((s) =>
      prisma.station.create({
        data: { ...s, ownerId: admin.id },
      })
    )
  );

  const [ps01, ps02, ps03] = stations;

  const owner = await prisma.user.create({
    data: {
      name: "Station Owner",
      email: "owner@pitstop.ev",
      passwordHash,
      role: "STATION_OWNER",
      stationId: ps01.id,
    },
  });

  await prisma.station.update({
    where: { id: ps01.id },
    data: { ownerId: owner.id },
  });

  await prisma.user.create({
    data: {
      name: "Operator Ali",
      email: "operator@pitstop.ev",
      passwordHash,
      role: "OPERATOR",
      stationId: ps01.id,
    },
  });

  const chargerDefs = [
    { code: "PS01-C1", stationId: ps01.id },
    { code: "PS01-C2", stationId: ps01.id },
    { code: "PS02-C1", stationId: ps02.id },
    { code: "PS02-C2", stationId: ps02.id },
    { code: "PS03-C1", stationId: ps03.id },
  ];

  const chargers = await Promise.all(
    chargerDefs.map((c) => prisma.charger.create({ data: c }))
  );

  const byCode = Object.fromEntries(chargers.map((c) => [c.code, c]));

  const sampleCustomers = [
    {
      phone: "+923000000001",
      name: "Ali",
      carModel: "BYD Atto 3",
      plateNumber: "ABC-123",
      tier: CustomerTier.SILVER,
      visitCount: 12,
    },
    {
      phone: "+923000000002",
      name: "Sara",
      carModel: "MG ZS EV",
      plateNumber: "LEA-456",
      tier: CustomerTier.SILVER,
      visitCount: 7,
    },
    {
      phone: "+923000000003",
      name: "Usman",
      carModel: "Hyundai Ioniq 5",
      plateNumber: "ISB-789",
      tier: CustomerTier.BRONZE,
      visitCount: 4,
    },
    {
      phone: "+923000000004",
      name: "Ayesha",
      carModel: "Hyundai Kona Electric",
      plateNumber: "RWP-321",
      tier: CustomerTier.BRONZE,
      visitCount: 2,
    },
    {
      phone: "+923000000005",
      name: "Hamza",
      carModel: "BYD Seal",
      plateNumber: "LHR-654",
      tier: CustomerTier.BRONZE,
      visitCount: 1,
    },
  ];

  const customers = await Promise.all(
    sampleCustomers.map((c) => prisma.customer.create({ data: c }))
  );

  const now = Date.now();
  const M = 60_000;

  // ACTIVE run on PS01-C1
  await prisma.chargingSession.create({
    data: {
      customerId: customers[0].id,
      chargerId: byCode["PS01-C1"].id,
      status: SessionStatus.ACTIVE,
      currentPct: 33,
      initialPct: 22,
      pctHistory: [
        { pct: 22, timestamp: new Date(now - 12 * M).toISOString() },
        { pct: 27, timestamp: new Date(now - 7 * M).toISOString() },
        { pct: 33, timestamp: new Date(now - 2 * M).toISOString() },
      ],
      startedAt: new Date(now - 12 * M),
    },
  });
  await prisma.charger.update({
    where: { id: byCode["PS01-C1"].id },
    data: { status: "OCCUPIED" },
  });

  // PAUSED tech issue PS01-C2
  const paused = await prisma.chargingSession.create({
    data: {
      customerId: customers[1].id,
      chargerId: byCode["PS01-C2"].id,
      status: SessionStatus.PAUSED,
      pausedReason: PausedReason.POWER_CUT,
      currentPct: 45,
      initialPct: 40,
      pctHistory: [
        { pct: 40, timestamp: new Date(now - 8 * M).toISOString() },
        { pct: 45, timestamp: new Date(now - 3 * M).toISOString() },
      ],
      startedAt: new Date(now - 8 * M),
      messages: {
        create: {
          sender: "OPERATOR",
          type: "ISSUE",
          text: "Pitstop EV Club: Power cut at charger PS01-C2. Charging of your MG ZS EV is paused at 45%. We are fixing it and will update you shortly.",
          createdAt: new Date(now - 3 * M),
        },
      },
    },
  });
  void paused;
  await prisma.charger.update({
    where: { id: byCode["PS01-C2"].id },
    data: { status: "OCCUPIED" },
  });

  // PAUSED car issue PS02-C1
  await prisma.chargingSession.create({
    data: {
      customerId: customers[2].id,
      chargerId: byCode["PS02-C1"].id,
      status: SessionStatus.PAUSED,
      pausedReason: PausedReason.CAR_ISSUE,
      currentPct: 60,
      initialPct: 55,
      pctHistory: [
        { pct: 55, timestamp: new Date(now - 9 * M).toISOString() },
        { pct: 60, timestamp: new Date(now - 4 * M).toISOString() },
      ],
      startedAt: new Date(now - 9 * M),
      messages: {
        create: {
          sender: "OPERATOR",
          type: "ISSUE",
          text: "Pitstop EV Club: There is a charging problem with your Hyundai Ioniq 5 at charger PS02-C1. Please come to the operator desk.",
          createdAt: new Date(now - 2 * M),
        },
      },
    },
  });
  await prisma.charger.update({
    where: { id: byCode["PS02-C1"].id },
    data: { status: "OCCUPIED" },
  });

  // PENDING PS02-C2
  await prisma.chargingSession.create({
    data: {
      customerId: customers[3].id,
      chargerId: byCode["PS02-C2"].id,
      status: SessionStatus.PENDING,
      currentPct: 0,
      initialPct: 0,
      pctHistory: [{ pct: 0, timestamp: new Date(now - 1 * M).toISOString() }],
    },
  });
  await prisma.charger.update({
    where: { id: byCode["PS02-C2"].id },
    data: { status: "OCCUPIED" },
  });

  // FULL PS03-C1
  await prisma.chargingSession.create({
    data: {
      customerId: customers[4].id,
      chargerId: byCode["PS03-C1"].id,
      status: SessionStatus.FULL,
      currentPct: 100,
      initialPct: 85,
      pctHistory: [
        { pct: 85, timestamp: new Date(now - 12 * M).toISOString() },
        { pct: 90, timestamp: new Date(now - 7 * M).toISOString() },
        { pct: 100, timestamp: new Date(now - 1 * M).toISOString() },
      ],
      startedAt: new Date(now - 12 * M),
      messages: {
        create: {
          sender: "OPERATOR",
          type: "FULL",
          text: "Pitstop EV Club: Dear Hamza, your BYD Seal is fully charged. Please come and collect your car. Thank you for using our services! Download our mobile app for more details and upcoming discounts.",
          createdAt: new Date(now - 1 * M),
        },
      },
    },
  });
  await prisma.charger.update({
    where: { id: byCode["PS03-C1"].id },
    data: { status: "OCCUPIED" },
  });

  console.log("Seed complete.");
  console.log("Accounts (password: PitstopEV!2026):");
  console.log("  admin@pitstop.ev");
  console.log("  owner@pitstop.ev");
  console.log("  operator@pitstop.ev");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
