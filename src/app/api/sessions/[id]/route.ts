import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeSession, sessionInclude } from "@/lib/session-dto";
import { verifyDeviceToken } from "@/lib/session-token";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await prisma.chargingSession.findUnique({
    where: { id: params.id },
    include: sessionInclude,
  });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  // Optional device token validation for customer views
  const auth = req.headers.get("x-device-token");
  if (auth) {
    const payload = await verifyDeviceToken(auth);
    if (!payload || payload.sessionId !== session.id) {
      return NextResponse.json({ error: "Invalid device token" }, { status: 403 });
    }
  }

  return NextResponse.json(serializeSession(session));
}
