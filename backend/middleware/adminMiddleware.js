const authorizeRoles = require("./roleMiddleware");

const adminOnly = authorizeRoles("admin");

module.exports = adminOnly;