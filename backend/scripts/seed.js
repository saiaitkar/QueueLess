// Creates the first admin account and (optionally) demo data.
//
//   npm run seed              -> admin + demo centers, services, counters, staff, customer
//   npm run seed:admin        -> admin account only
//
// Safe to run more than once: existing records are left untouched.

require("dotenv").config({ quiet: true, path: require("path").join(__dirname, "..", ".env") });

const dns = require("dns");
const dnsSetting = (process.env.DNS_SERVERS || "8.8.8.8,8.8.4.4").trim();
if (
  (process.env.MONGO_URI || "").startsWith("mongodb+srv://") &&
  dnsSetting.toLowerCase() !== "system"
) {
  dns.setServers(dnsSetting.split(",").map((s) => s.trim()).filter(Boolean));
}

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const ServiceCenter = require("../models/ServiceCenter");
const Service = require("../models/Service");
const Counter = require("../models/Counter");

const adminOnly = process.argv.includes("--admin-only");

const ensureUser = async ({ name, email, password, role, phone }) => {
  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`  = ${role.padEnd(8)} ${email} (already exists, password unchanged)`);
    return existing;
  }
  const user = await User.create({
    name,
    email,
    phone,
    role,
    password: await bcrypt.hash(password, 12)
  });
  console.log(`  + ${role.padEnd(8)} ${email} / ${password}`);
  return user;
};

const ensureCenter = async (data, adminId) => {
  const existing = await ServiceCenter.findOne({ name: data.name });
  if (existing) {
    console.log(`  = center   ${data.name}`);
    return existing;
  }
  const center = await ServiceCenter.create({ ...data, createdBy: adminId });
  console.log(`  + center   ${data.name}`);
  return center;
};

const ensureService = async (centerId, data) => {
  const existing = await Service.findOne({ serviceCenter: centerId, name: data.name });
  if (existing) return existing;
  const service = await Service.create({ ...data, serviceCenter: centerId });
  console.log(`  + service  ${data.name} (${data.prefix})`);
  return service;
};

const ensureCounter = async (centerId, serviceId, counterNumber, staffId) => {
  const existing = await Counter.findOne({ serviceCenter: centerId, counterNumber });
  if (existing) return existing;

  // A staff member works at one counter at a time
  const staffBusy = staffId ? await Counter.findOne({ assignedStaff: staffId }) : null;

  const counter = await Counter.create({
    serviceCenter: centerId,
    service: serviceId,
    counterNumber,
    name: `Counter ${counterNumber}`,
    assignedStaff: staffBusy ? null : staffId || null
  });
  console.log(`  + counter  ${counter.name}`);
  return counter;
};

const run = async () => {
  await connectDB();

  console.log("\nAccounts");
  const admin = await ensureUser({
    name: "QueueLess Admin",
    email: (process.env.SEED_ADMIN_EMAIL || "admin@queueless.com").toLowerCase(),
    password: process.env.SEED_ADMIN_PASSWORD || "Admin@123",
    role: "admin"
  });

  if (!adminOnly) {
    const staff1 = await ensureUser({
      name: "Priya Sharma",
      email: "staff1@queueless.com",
      password: "Staff@123",
      role: "staff"
    });
    const staff2 = await ensureUser({
      name: "Rahul Patil",
      email: "staff2@queueless.com",
      password: "Staff@123",
      role: "staff"
    });
    const staff3 = await ensureUser({
      name: "Sneha Kulkarni",
      email: "staff3@queueless.com",
      password: "Staff@123",
      role: "staff"
    });
    await ensureUser({
      name: "Demo Customer",
      email: "customer@queueless.com",
      password: "Customer@123",
      role: "customer",
      phone: "9876543210"
    });

    console.log("\nCenters, services and counters");

    const hospital = await ensureCenter(
      {
        name: "City Care Hospital - OPD",
        description: "Outpatient consultations, pharmacy and diagnostic lab.",
        address: "FC Road, Shivajinagar, Pune 411005",
        contactNumber: "020 2553 0000",
        email: "opd@citycare.example",
        openingHours: "Mon-Sat, 9:00 AM - 6:00 PM"
      },
      admin._id
    );

    const consult = await ensureService(hospital._id, {
      name: "General Consultation",
      prefix: "G",
      description: "See a general physician.",
      averageServiceTime: 10
    });
    const pharmacy = await ensureService(hospital._id, {
      name: "Pharmacy",
      prefix: "P",
      description: "Collect prescribed medicines.",
      averageServiceTime: 4
    });
    const lab = await ensureService(hospital._id, {
      name: "Lab Tests",
      prefix: "L",
      description: "Blood and urine sample collection.",
      averageServiceTime: 7
    });

    await ensureCounter(hospital._id, consult._id, 1, staff1._id);
    await ensureCounter(hospital._id, pharmacy._id, 2, staff2._id);
    await ensureCounter(hospital._id, lab._id, 3, null);

    const civic = await ensureCenter(
      {
        name: "Citizen Facilitation Center",
        description: "Municipal certificates, property tax and utility services.",
        address: "Ward Office, Kothrud, Pune 411038",
        contactNumber: "020 2545 1111",
        openingHours: "Mon-Fri, 10:00 AM - 5:00 PM"
      },
      admin._id
    );

    const certificates = await ensureService(civic._id, {
      name: "Birth & Death Certificates",
      prefix: "C",
      averageServiceTime: 8
    });
    await ensureService(civic._id, {
      name: "Property Tax",
      prefix: "T",
      averageServiceTime: 6
    });

    await ensureCounter(civic._id, certificates._id, 1, staff3._id);
  }

  console.log("\nDone. Log in as the admin to manage everything from the dashboard.\n");
};

run()
  .catch((error) => {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.connection.close());
