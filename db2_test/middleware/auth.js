const ErrorHandler = require("../utils/ErrorHandler");
const catchAsyncErrors = require("./catchAsyncErrors");
const jwt = require("jsonwebtoken");
const pool = require("../db/db");

// ✅ USER AUTH
exports.isAuthenticated = catchAsyncErrors(async (req, res, next) => {
  const { token } = req.cookies;
  if (!token) return next(new ErrorHandler("Please login to continue", 401));

  const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
  const [users] = await pool.query("SELECT * FROM Users WHERE id = ?", [decoded.id]);

  if (users.length === 0) return next(new ErrorHandler("User not found", 401));

  req.user = users[0];
  next();
});

// ✅ SELLER AUTH
exports.isSeller = catchAsyncErrors(async (req, res, next) => {
  const { seller_token } = req.cookies;
  if (!seller_token) return next(new ErrorHandler("Please login to continue", 401));

  const decoded = jwt.verify(seller_token, process.env.JWT_SECRET_KEY);
  const [sellers] = await pool.query("SELECT * FROM Shops WHERE id = ?", [decoded.id]);

  if (sellers.length === 0) return next(new ErrorHandler("Seller not found", 401));

  req.seller = sellers[0];
  next();
});

// ✅ ADMIN AUTH (NO DB)
exports.isAdminAuthenticated = (req, res, next) => {
  const { admin_token } = req.cookies;
  if (!admin_token) return next(new ErrorHandler("Admin login required", 401));

  try {
    const decoded = jwt.verify(admin_token, process.env.JWT_SECRET_KEY);

    if (decoded.email !== process.env.ADMIN_EMAIL || decoded.role !== "admin") {
      return next(new ErrorHandler("Invalid admin token", 403));
    }

    req.admin = { email: decoded.email, role: "admin" };
    next();
  } catch (err) {
    return next(new ErrorHandler("Invalid admin token", 403));
  }
};

// ✅ ONLY ADMIN CAN ACCESS - checks if email ends with @hyperlocal.com
exports.isAdmin = (req, res, next) => {
  try {
    if (!req.user) {
      return next(new ErrorHandler("User not authenticated", 401));
    }

    if (!req.user.email || !req.user.email.endsWith("@hyperlocal.com")) {
      return next(new ErrorHandler("Unauthorized access", 403));
    }

    next();
  } catch (error) {
    return next(new ErrorHandler(error.message, 500));
  }
};


exports.isAdminAuthenticatedMiddleware = catchAsyncErrors(async (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1] || req.cookies.admin_token;

  if (!token) return res.status(401).json({ message: "Admin login required" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
    if (decoded.role !== "admin") {
      return res.status(403).json({ message: "Admin only" });
    }
    
    // Verify that the admin exists in the Admins table
    const [admins] = await pool.query("SELECT * FROM Admins WHERE id = ?", [decoded.id]);
    if (admins.length > 0) {
      req.admin = admins[0];
    } else {
      return res.status(403).json({ message: "Admin account not found" });
    }
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
});