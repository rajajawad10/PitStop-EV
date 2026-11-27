import { SignJWT, jwtVerify } from "jose";

const secret = () =>
  new TextEncoder().encode(
    process.env.SESSION_TOKEN_SECRET || process.env.NEXTAUTH_SECRET || "dev-secret"
  );

export async function createDeviceToken(payload: {
  sessionId: string;
  customerId: string;
}): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
}

export async function verifyDeviceToken(
  token: string
): Promise<{ sessionId: string; customerId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (
      typeof payload.sessionId === "string" &&
      typeof payload.customerId === "string"
    ) {
      return { sessionId: payload.sessionId, customerId: payload.customerId };
    }
    return null;
  } catch {
    return null;
  }
}

export const DEVICE_STORAGE_KEY = "pitstop_device_session";
export const ME_STORAGE_KEY = "pitstop_me";
