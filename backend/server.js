require("dotenv").config({ quiet: true });

// mongodb+srv:// URIs need a DNS SRV lookup. Some Windows/ISP resolvers
// refuse those, so (as before) we use public DNS servers for Atlas URIs.
// Set DNS_SERVERS=system in .env to keep your machine's own DNS instead.
const dns = require("dns");
const dnsSetting = (process.env.DNS_SERVERS || "8.8.8.8,8.8.4.4").trim();
if (
  (process.env.MONGO_URI || "").startsWith("mongodb+srv://") &&
  dnsSetting.toLowerCase() !== "system"
) {
  dns.setServers(dnsSetting.split(",").map((s) => s.trim()).filter(Boolean));
}

const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const http = require("http");
const mongoose = require("mongoose");

const connectDB = require("./config/db");
const { initSocket } = require("./sockets/queueSocket");
const { expireStaleTokens } = require("./services/queueService");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");

const authRoutes = require("./routes/authRoutes");
const serviceCenterRoutes = require("./routes/serviceCenterRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const tokenRoutes = require("./routes/tokenRoutes");
const queueRoutes = require("./routes/queueRoutes");
const staffRoutes = require("./routes/staffRoutes");
const adminRoutes = require("./routes/adminRoutes");

// ---------------------------------------------------------------- config

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is missing. Add it to backend/.env (see .env.example).");
  process.exit(1);
}

if (process.env.JWT_SECRET === "your_long_random_secret") {
  console.warn("Warning: JWT_SECRET is still the example value. Change it before deploying.");
}

const PORT = process.env.PORT || 5000;

// Browsers allowed to call the API (comma separated)
const allowedOrigins = (
  process.env.CLIENT_URL || "http://localhost:5173,http://127.0.0.1:5173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// ------------------------------------------------------------------- app

const app = express();
const server = http.createServer(app);

initSocket(server, allowedOrigins);

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    time: new Date().toISOString()
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/service-centers", serviceCenterRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/tokens", tokenRoutes);
app.use("/api/queue", queueRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/admin", adminRoutes);

app.use("/api", notFound);

// If the frontend has been built (npm run build in /frontend), serve it
// from here so the whole app runs on one port.
const clientDist = path.join(__dirname, "..", "frontend", "dist");
const hasClientBuild = fs.existsSync(path.join(clientDist, "index.html"));

if (hasClientBuild) {
  app.use(express.static(clientDist));

  // Single-page app: let React Router handle every other GET
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/socket.io")) return next();
    res.sendFile(path.join(clientDist, "index.html"));
  });
} else {
  app.get("/", (req, res) => {
    res.send("QueueLess Backend is running!");
  });
}

app.use(errorHandler);

// ----------------------------------------------------------------- start

const startServer = async () => {
  try {
    await connectDB();

    const expired = await expireStaleTokens();
    if (expired) console.log(`Closed ${expired} unserved token(s) from previous days`);

    // Keep doing that in the background (handles the midnight rollover)
    setInterval(() => {
      expireStaleTokens().catch((error) =>
        console.error("Token expiry job failed:", error.message)
      );
    }, 10 * 60 * 1000).unref();

    server.on("error", (error) => {
      if (error.code === "EADDRINUSE") {
        console.error(
          `Port ${PORT} is already in use. Stop the other process or set PORT in backend/.env.`
        );
      } else {
        console.error("Server error:", error.message);
      }
      process.exit(1);
    });

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      if (hasClientBuild) {
        console.log(`App available at http://localhost:${PORT}`);
      }
    });
  } catch (error) {
    console.error("Backend startup failed:", error.message);
    process.exit(1);
  }
};

const shutdown = async () => {
  server.close();
  await mongoose.connection.close().catch(() => {});
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer();
