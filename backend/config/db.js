const mongoose = require("mongoose");

mongoose.set("strictQuery", true);

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing. Add it to backend/.env (see .env.example).");
  }

  try {
    await mongoose.connect(process.env.MONGO_URI, {
      // Fail fast with a clear message instead of hanging for 30s
      serverSelectionTimeoutMS: 15000
    });
    console.log(`MongoDB Connected Successfully (${mongoose.connection.name})`);
  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);

    if (/querySrv|ENOTFOUND|ECONNREFUSED|timed out|Server selection/i.test(error.message)) {
      console.error(
        [
          "",
          "  Tips:",
          "  - MongoDB Atlas: add your current IP under Network Access (or allow 0.0.0.0/0 for testing).",
          "  - Check the username/password in MONGO_URI.",
          "  - querySrv errors mean the Atlas address could not be looked up. In backend/.env try",
          "    DNS_SERVERS=system (your own DNS) or DNS_SERVERS=1.1.1.1, then restart.",
          "  - Or use a local database: MONGO_URI=mongodb://127.0.0.1:27017/QueueLess",
          ""
        ].join("\n")
      );
    }

    throw error;
  }
};

module.exports = connectDB;
