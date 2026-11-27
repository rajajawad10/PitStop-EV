import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { serializeSession, sessionInclude } from "@/lib/session-dto";
import { emitSessionEvent } from "@/lib/socket-server";
import { verifyDeviceToken } from "@/lib/session-token";
import { OPEN_STATUSES } from "@/lib/constants";

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  const body = await req.json();
  const text = String(body.text || "").trim();
  const asIssue = !!body.asIssue;
  const sender = body.sender === "CUSTOMER" ? "CUSTOMER" : "OPERATOR";

  if (!text) {
    return NextResponse.json(
      { error: "Type a message first." },
      { status: 400 }
    );
  }

  const existing = await prisma.chargingSession.findUnique({
    where: { id: params.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  const isOpen = (OPEN_STATUSES as readonly string[]).includes(existing.status);
  if (!isOpen && !(existing.status === "CLOSED" && existing.isStopped)) {
    return NextResponse.json({ error: "Session not available." }, { status: 400 });
  }

  let opId: string | undefined;
  if (sender === "OPERATOR") {
    const auth = await getServerSession(authOptions);
    if (!requireRole(auth?.user?.role, ["OPERATOR", "ADMIN", "STATION_OWNER"])) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    opId = auth!.user.id;
  } else {
    // Car owner: accept device token OR public session link (cuid capability URL)
    const token = req.headers.get("x-device-token") || body.deviceToken;
    if (token) {
      const payload = await verifyDeviceToken(token);
      if (!payload || payload.sessionId !== params.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }
  }

  const updated = await prisma.chargingSession.update({
    where: { id: params.id },
    data: {
      status: asIssue && sender === "OPERATOR" ? "PAUSED" : existing.status,
      pausedReason:
        asIssue && sender === "OPERATOR" ? "TECH_ISSUE" : existing.pausedReason,
      ...(opId
        ? {
            lastHandledById: opId,
            startedById: existing.startedById || opId,
          }
        : {}),
      messages: {
        create: {
          sender,
          type:
            sender === "CUSTOMER"
              ? "REPLY"
              : asIssue
                ? "ISSUE"
                : "INFO",
          text,
        },
      },
    },
    include: sessionInclude,
  });

  const serialized = serializeSession(updated);
  emitSessionEvent("session:message", serialized);
  emitSessionEvent("session:updated", serialized);
  return NextResponse.json(serialized);
}
