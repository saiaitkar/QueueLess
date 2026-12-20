const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

let io = null;

// Rooms used:
//   center:<centerId>  - everyone looking at a center (lists, display board, staff)
//   user:<userId>      - a logged-in user's own notifications ("your token was called")
const centerRoom = (centerId) => `center:${centerId}`;
const userRoom = (userId) => `user:${userId}`;

const initSocket = (server, allowedOrigins) => {
  io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"]
    }
  });

  io.on("connection", (socket) => {
    // A logged-in client sends its JWT in the handshake so we can
    // deliver personal notifications to it.
    const token = socket.handshake.auth && socket.handshake.auth.token;

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.data.userId = decoded.id;
        socket.join(userRoom(decoded.id));
      } catch {
        // Invalid/expired token: still allow anonymous use (display board)
      }
    }

    socket.on("center:join", (centerId) => {
      if (typeof centerId === "string" && centerId.length <= 64) {
        socket.join(centerRoom(centerId));
      }
    });

    socket.on("center:leave", (centerId) => {
      if (typeof centerId === "string") {
        socket.leave(centerRoom(centerId));
      }
    });
  });

  return io;
};

const getIO = () => io;

// Tell every screen watching a center that its queue changed.
// Clients re-fetch the queue snapshot when they receive this.
const emitQueueUpdate = (centerId, details = {}) => {
  if (!io || !centerId) return;

  io.to(centerRoom(String(centerId))).emit("queue:updated", {
    centerId: String(centerId),
    at: new Date().toISOString(),
    ...details
  });
};

// Announce a called token on the display board (shown + spoken)
const emitAnnouncement = (centerId, announcement) => {
  if (!io || !centerId) return;

  io.to(centerRoom(String(centerId))).emit("token:announce", announcement);
};

// Personal notification for one user
const notifyUser = (userId, event, payload) => {
  if (!io || !userId) return;

  io.to(userRoom(String(userId))).emit(event, payload);
};

module.exports = {
  initSocket,
  getIO,
  emitQueueUpdate,
  emitAnnouncement,
  notifyUser
};
