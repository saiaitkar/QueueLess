const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role
});

const signToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      role: user.role
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d"
    }
  );

// Register a new customer
const registerUser = async (req, res) => {
  const { name, email, password, phone } = req.body || {};

  if (!name || !email || !password) {
    return res.status(400).json({
      message: "Please provide name, email and password"
    });
  }

  if (typeof password !== "string" || password.length < 8) {
    return res.status(400).json({
      message: "Password must contain at least 8 characters"
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();

  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    return res.status(400).json({
      message: "Please provide a valid email address"
    });
  }

  const existingUser = await User.findOne({
    email: normalizedEmail
  });

  if (existingUser) {
    return res.status(409).json({
      message: "Email already registered"
    });
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    phone: phone ? String(phone).trim() : undefined,
    password: hashedPassword,
    role: "customer"
  });

  // Log the new customer straight in
  return res.status(201).json({
    message: "Registration successful",
    token: signToken(user),
    user: publicUser(user)
  });
};

// Login existing user
const loginUser = async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({
      message: "Email and password are required"
    });
  }

  const user = await User.findOne({
    email: String(email).trim().toLowerCase()
  });

  if (!user) {
    return res.status(401).json({
      message: "Invalid email or password"
    });
  }

  const passwordMatch = await bcrypt.compare(String(password), user.password);

  if (!passwordMatch) {
    return res.status(401).json({
      message: "Invalid email or password"
    });
  }

  if (!user.isActive) {
    return res.status(403).json({
      message: "This account has been disabled. Please contact the administrator."
    });
  }

  return res.status(200).json({
    message: "Login successful",
    token: signToken(user),
    user: publicUser(user)
  });
};

// Currently logged-in user (used by the frontend on page load)
const getMe = async (req, res) => {
  const user = await User.findById(req.user.id).select("-password");

  res.status(200).json({
    message: "Protected route accessed successfully",
    user: publicUser(user)
  });
};

module.exports = {
  registerUser,
  loginUser,
  getMe
};
