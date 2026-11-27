import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { Server as IOServer } from "socket.io";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || "localhost";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  const io = new IOServer(httpServer, {
    path: "/api/socketio",
    addTrailingSlash: false,
    cors: { origin: "*" },
  });

  global.io = io;

  io.on("connection", (socket) => {
    socket.on("join:session", (sessionId: string) => {
      if (sessionId) socket.join(`session:${sessionId}`);
    });
    socket.on("join:operator", () => {
      socket.join("operators");
    });
  });

  httpServer.listen(port, () => {
    console.log(`> Pitstop EV Club ready on http://${hostname}:${port}`);
  });
});
