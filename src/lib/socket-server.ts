import type { Server as IOServer } from "socket.io";

declare global {
  // eslint-disable-next-line no-var
  var io: IOServer | undefined;
}

export function getIO(): IOServer | undefined {
  return global.io;
}

export function emitSessionEvent(
  event:
    | "session:created"
    | "session:updated"
    | "session:message"
    | "session:moved"
    | "session:closed",
  payload: unknown
) {
  const io = getIO();
  if (io) io.emit(event, payload);
}
