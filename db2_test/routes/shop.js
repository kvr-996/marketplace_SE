const express = require("express");
const path = require("path");
const router = express.Router();
const fs = require("fs");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
// const sendMail = require("../utils/sendMail"); // No longer needed for activation
const {
  isAuthenticated,
  isSeller,
  isAdmin,
  isAdminAuthenticatedMiddleware,
} = require("../middleware/auth");
const { upload } = require("../multer");
const catchAsyncErrors = require("../middleware/catchAsyncErrors");
const ErrorHandler = require("../utils/ErrorHandler");
const pool = require("../db/db"); // Corrected path
const { getCoordinatesFromPincode } = require("../utils/geoService");

const sendShopToken = require("../utils/shopToken");

// --- createActivationToken function REMOVED ---

// create shop (Direct Registration)
router.post(
  "/create-shop",
  upload.single("file"),
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { email, name, password, address, phoneNumber, zipCode } = req.body;

      if (email && email.endsWith("@hyperlocal.com")) {
        if (req.file) fs.unlink(`uploads/${req.file.filename}`, () => {});
        return next(
          new ErrorHandler("Invalid email domain for seller registration", 400)
        );
      }

      const [existingShop] = await pool.query(
        "SELECT * FROM Shops WHERE email = ?",
        [email]
      );
      if (existingShop.length > 0) {
        if (req.file) fs.unlink(`uploads/${req.file.filename}`, () => {});
        return next(new ErrorHandler("Shop already exists", 400));
      }

      const fileUrl = req.file ? req.file.filename : null;
      const hashedPassword = await bcrypt.hash(password, 10);

      // ✅ Fetch coordinates using zipcode
      let latitude = null;
      let longitude = null;
      if (zipCode) {
        const coords = await getCoordinatesFromPincode(zipCode);
        if (coords) {
          latitude = coords.latitude;
          longitude = coords.longitude;
        }
      }

      const [result] = await pool.query(
        `INSERT INTO Shops (name, email, avatar, password, zipcode, latitude, longitude, address, phoneNumber, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          name,
          email,
          fileUrl,
          hashedPassword,
          zipCode,
          latitude,
          longitude,
          address,
          phoneNumber,
        ]
      );

      const [shopRows] = await pool.query("SELECT * FROM Shops WHERE id = ?", [
        result.insertId,
      ]);
      if (shopRows.length === 0) {
        return next(
          new ErrorHandler("Failed to create shop after insert", 500)
        );
      }

      sendShopToken(shopRows[0], 201, res);
    } catch (error) {
      if (req.file) fs.unlink(`uploads/${req.file.filename}`, () => {});
      return next(new ErrorHandler(error.message, 400));
    }
  })
);

// --- activate shop route REMOVED ---

// login shop
router.post(
  "/login-shop",
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return next(new ErrorHandler("Please provide all the fields!", 400));
      }

      // Prevent admin emails from logging in as sellers
      if (email && email.endsWith("@hyperlocal.com")) {
        return next(
          new ErrorHandler("Use admin login for @hyperlocal.com emails", 400)
        );
      }

      const [users] = await pool.query("SELECT * FROM Shops WHERE email = ?", [
        email,
      ]);
      if (users.length === 0) {
        return next(new ErrorHandler("Seller doesn't exist!", 400));
      }

      const user = users[0];

      // Compare password with bcrypt
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return next(
          new ErrorHandler("Please provide the correct information", 400)
        );
      }

      sendShopToken(user, 201, res);
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// load shop
router.get(
  "/getSeller",
  isSeller,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const [shops] = await pool.query("SELECT * FROM Shops WHERE id = ?", [
        req.seller.id,
      ]);
      if (shops.length === 0) {
        return next(new ErrorHandler("User doesn't exist", 400));
      }
      res.status(200).json({
        success: true,
        seller: shops[0],
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// log out from shop
router.get(
  "/logout",
  catchAsyncErrors(async (req, res, next) => {
    try {
      res.cookie("seller_token", null, {
        expires: new Date(Date.now()),
        httpOnly: true,
      });
      res.status(201).json({
        success: true,
        message: "Log out successful!",
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// get shop info by id
router.get(
  "/get-shop-info/:id",
  catchAsyncErrors(async (req, res, next) => {
    try {
      const [shops] = await pool.query("SELECT * FROM Shops WHERE id = ?", [
        req.params.id,
      ]);
      if (shops.length === 0) {
        return next(new ErrorHandler("Shop not found with this id", 404));
      }
      res.status(200).json({
        success: true,
        shop: shops[0],
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// update shop avatar
router.put(
  "/update-shop-avatar",
  isSeller,
  upload.single("image"),
  catchAsyncErrors(async (req, res, next) => {
    try {
      const [shops] = await pool.query("SELECT * FROM Shops WHERE id = ?", [
        req.seller.id,
      ]);
      if (shops.length === 0) {
        return next(new ErrorHandler("Seller not found", 400));
      }

      const shop = shops[0];
      const existAvatarPath = `uploads/${shop.avatar}`;
      if (fs.existsSync(existAvatarPath)) {
        fs.unlinkSync(existAvatarPath);
      }

      const fileUrl = req.file.filename;

      await pool.query("UPDATE Shops SET avatar = ? WHERE id = ?", [
        fileUrl,
        req.seller.id,
      ]);

      const [updatedShops] = await pool.query(
        "SELECT * FROM Shops WHERE id = ?",
        [req.seller.id]
      );

      res.status(200).json({
        success: true,
        seller: updatedShops[0],
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

router.put(
  "/update-seller-info",
  isSeller,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { name, description, address, phoneNumber, zipCode } = req.body;

      const [shops] = await pool.query("SELECT * FROM Shops WHERE id = ?", [
        req.seller.id,
      ]);
      if (shops.length === 0) {
        return next(new ErrorHandler("Shop not found", 400));
      }

      let latitude = shops[0].latitude;
      let longitude = shops[0].longitude;

      if (zipCode && zipCode !== shops[0].zipCode) {
        const coords = await getCoordinatesFromPincode(zipCode);
        if (coords) {
          latitude = coords.latitude;
          longitude = coords.longitude;
        }
      }

      await pool.query(
        "UPDATE Shops SET name = ?, description = ?, address = ?, phoneNumber = ?, zipcode = ?, latitude = ?, longitude = ?, updatedAt = NOW() WHERE id = ?",
        [
          name,
          description,
          address,
          phoneNumber,
          zipCode,
          latitude,
          longitude,
          req.seller.id,
        ]
      );

      const [updatedShop] = await pool.query(
        "SELECT * FROM Shops WHERE id = ?",
        [req.seller.id]
      );
      res.status(201).json({ success: true, shop: updatedShop[0] });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// all sellers --- public (for browsing shops)
router.get(
  "/all-shops",
  catchAsyncErrors(async (req, res, next) => {
    try {
      const [sellers] = await pool.query(
        "SELECT id, name, email, avatar, address, phoneNumber, zipCode, description, createdAt FROM Shops ORDER BY createdAt DESC"
      );
      res.status(200).json({
        success: true,
        shops: sellers,
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// all sellers --- for admin
router.get(
  "/admin-all-sellers",
  isAdminAuthenticatedMiddleware,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const [sellers] = await pool.query(
        "SELECT * FROM Shops ORDER BY createdAt DESC"
      );
      res.status(201).json({
        success: true,
        sellers,
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// delete seller --- admin
router.delete(
  "/delete-seller/:id",
  isAdminAuthenticatedMiddleware,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const [sellers] = await pool.query("SELECT * FROM Shops WHERE id = ?", [
        req.params.id,
      ]);
      if (sellers.length === 0) {
        return next(
          new ErrorHandler("Seller is not available with this id", 400)
        );
      }

      await pool.query("DELETE FROM Shops WHERE id = ?", [req.params.id]);

      res.status(201).json({
        success: true,
        message: "Seller deleted successfully!",
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// verify/unverify seller --- admin
router.put(
  "/verify-seller/:id",
  isAuthenticated,
  isAdmin,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { verified } = req.body;
      const shopId = req.params.id;

      // Check if shop exists
      const [shops] = await pool.query("SELECT * FROM Shops WHERE id = ?", [
        shopId,
      ]);
      if (shops.length === 0) {
        return next(new ErrorHandler("Shop not found with this id", 400));
      }

      // Update verification status (using a verified field - add this column to database if needed)
      // ALTER TABLE Shops ADD COLUMN verified BOOLEAN DEFAULT 0;
      await pool.query(
        "UPDATE Shops SET verified = ?, updatedAt = NOW() WHERE id = ?",
        [verified ? 1 : 0, shopId]
      );

      const [updatedShops] = await pool.query(
        "SELECT * FROM Shops WHERE id = ?",
        [shopId]
      );

      res.status(200).json({
        success: true,
        shop: updatedShops[0],
        message: `Shop ${verified ? "verified" : "unverified"} successfully!`,
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// update seller withdraw methods --- sellers
router.put(
  "/update-payment-methods",
  isSeller,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { withdrawMethod } = req.body;

      await pool.query("UPDATE Shops SET withdrawMethod = ? WHERE id = ?", [
        withdrawMethod,
        req.seller.id,
      ]);

      const [updatedShops] = await pool.query(
        "SELECT * FROM Shops WHERE id = ?",
        [req.seller.id]
      );

      res.status(201).json({
        success: true,
        seller: updatedShops[0],
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);


// ✅ Fetch nearby shops based on user’s location
router.get("/nearby-shops/:userId", async (req, res) => {
  try {
    const userId = req.params.userId;
    const radiusKm = parseFloat(req.query.radius) || 20;
    //console.log(userId, radiusKm);
    // Get user location
    const [userRows] = await pool.query(
      "SELECT latitude, longitude FROM Users WHERE id = ?",
      [userId]
    );
    console.log(userRows);
    if (!userRows.length) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const { latitude, longitude } = userRows[0];

    if (!latitude || !longitude) {
      return res
        .status(400)
        .json({ success: false, message: "User location not set" });
    }

    // ✅ Find shops near the user using the Haversine formula
    const [shops] = await pool.query(
      `
      SELECT 
        id, name, address, latitude, longitude, phoneNumber, email,
        (6371 * ACOS(
          COS(RADIANS(?)) * COS(RADIANS(latitude)) *
          COS(RADIANS(longitude) - RADIANS(?)) +
          SIN(RADIANS(?)) * SIN(RADIANS(latitude))
        )) AS distance
      FROM Shops
      HAVING distance <= ?
      ORDER BY distance ASC
      `,
      [latitude, longitude, latitude, radiusKm]
    );
    console.log(shops);
    return res.status(200).json({ success: true, shops });
  } catch (err) {
    console.error("Nearby shops error:", err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
});

module.exports = router;

// delete seller withdraw methods --- only seller
router.delete(
  "/delete-withdraw-method/",
  isSeller,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const [shops] = await pool.query("SELECT * FROM Shops WHERE id = ?", [
        req.seller.id,
      ]);
      if (shops.length === 0) {
        return next(new ErrorHandler("Seller not found with this id", 400));
      }

      await pool.query("UPDATE Shops SET withdrawMethod = NULL WHERE id = ?", [
        req.seller.id,
      ]);

      const [updatedShops] = await pool.query(
        "SELECT * FROM Shops WHERE id = ?",
        [req.seller.id]
      );

      res.status(201).json({
        success: true,
        seller: updatedShops[0],
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

module.exports = router;
