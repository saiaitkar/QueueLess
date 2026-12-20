const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer ")
  ) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    return res.status(401).json({
      message: "Not authorized. Please login first."
    });
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      message: "Invalid or expired token"
    });
  }

  // Load the user so that deleted/deactivated accounts and role changes
  // take effect immediately instead of when the JWT expires.
  const user = await User.findById(decoded.id).select("-password");

  if (!user || !user.isActive) {
    return res.status(401).json({
      message: "Account not found or disabled"
    });
  }

  req.user = {
    id: String(user._id),
    role: user.role,
    name: user.name,
    email: user.email
  };

  next();
};

module.exports = { protect };
