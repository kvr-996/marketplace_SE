const express = require("express");
const path = require("path");
const router = express.Router();
const fs = require("fs");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const axios = require("axios");
const {
  isAuthenticated,
  isSeller,
  isAdmin,
  isAdminAuthenticatedMiddleware,
} = require("../middleware/auth");
const { upload } = require("../multer");
const catchAsyncErrors = require("../middleware/catchAsyncErrors");
const ErrorHandler = require("../utils/ErrorHandler");
const pool = require("../db/db");
const sendToken = require("../utils/jwtToken");
const {
  getCoordinatesFromPincode,
  getCoordinatesFromZipcode,
} = require("../utils/geoService");

// --------------------- CREATE USER ---------------------
router.post(
  "/create-user",
  upload.single("file"),
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { email, name, password, zipCode } = req.body;

      if (email && email.endsWith("@hyperlocal.com")) {
        if (req.file) fs.unlink(`uploads/${req.file.filename}`, () => {});
        return next(
          new ErrorHandler("Invalid email domain for user registration", 400)
        );
      }

      const [existingUser] = await pool.query(
        "SELECT * FROM Users WHERE email = ?",
        [email]
      );
      if (existingUser.length > 0) {
        if (req.file) fs.unlink(`uploads/${req.file.filename}`, () => {});
        return next(new ErrorHandler("User already exists", 400));
      }

      const fileUrl = req.file ? req.file.filename : null;
      const hashedPassword = await bcrypt.hash(password, 10);

      // ✅ Get coordinates from zipcode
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
        `INSERT INTO Users (name, email, avatar, password, zipcode, latitude, longitude, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          name,
          email,
          fileUrl,
          hashedPassword,
          zipCode || null,
          latitude,
          longitude,
        ]
      );

      const [userRows] = await pool.query("SELECT * FROM Users WHERE id = ?", [
        result.insertId,
      ]);
      if (userRows.length === 0) {
        return next(
          new ErrorHandler("Failed to create user after insert", 500)
        );
      }

      const user = userRows[0];
      sendToken(user, 201, res);
    } catch (error) {
      if (req.file) fs.unlink(`uploads/${req.file.filename}`, () => {});
      return next(new ErrorHandler(error.message, 400));
    }
  })
);

// --------------------- UPDATE USER INFO ---------------------
router.put(
  "/update-user-info",
  isAuthenticated,
  upload.single("file"),
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { name, email, phoneNumber, address, city, country, zipCode } =
        req.body;
      const userId = req.user.id;

      // Check if user exists
      const [currentUser] = await pool.query(
        "SELECT * FROM Users WHERE id = ?",
        [userId]
      );
      if (currentUser.length === 0) {
        return next(new ErrorHandler("User not found", 404));
      }

      const user = currentUser[0];

      let latitude = user.latitude;
      let longitude = user.longitude;

      // Update coordinates if zip code has changed
      // if (zipCode && zipCode !== user.zipCode) {
      //   const coords = await getCoordinatesFromPincode(zipCode);
      //   if (coords) {
      //     latitude = coords.latitude;
      //     longitude = coords.longitude;
      //   }
      // }
      if (zipCode && zipCode !== user.zipCode) {
        console.log("📦 Zip code changed:", zipCode);
        let coords = await getCoordinatesFromPincode(zipCode);

        if (!coords) {
          console.log("⚠️ Nominatim failed — trying Zippopotam...");
          coords = await getCoordinatesFromZipcode(zipCode);
        }

        if (coords) {
          latitude = coords.latitude;
          longitude = coords.longitude;
          console.log("✅ Coordinates fetched:", coords);
        } else {
          console.log("❌ Could not fetch coordinates for zip:", zipCode);
        }
      } else {
        console.log("ℹ️ No zipcode change or zipcode missing:", zipCode);
      }

      const updates = [];
      const values = [];

      if (name) {
        updates.push("name = ?");
        values.push(name);
      }
      if (email) {
        updates.push("email = ?");
        values.push(email);
      }
      if (phoneNumber) {
        updates.push("phoneNumber = ?");
        values.push(phoneNumber);
      }
      if (address) {
        updates.push("address = ?");
        values.push(address);
      }
      if (city) {
        updates.push("city = ?");
        values.push(city);
      }
      if (country) {
        updates.push("country = ?");
        values.push(country);
      }
      if (zipCode) {
        updates.push("zipcode = ?");
        values.push(zipCode);
        updates.push("latitude = ?");
        values.push(latitude);
        updates.push("longitude = ?");
        values.push(longitude);
      }
      if (req.file) {
        if (user.avatar) fs.unlink(`uploads/${user.avatar}`, () => {});
        updates.push("avatar = ?");
        values.push(req.file.filename);
      }

      updates.push("updatedAt = NOW()");
      values.push(userId);

      await pool.query(
        `UPDATE Users SET ${updates.join(", ")} WHERE id = ?`,
        values
      );

      const [updatedUser] = await pool.query(
        "SELECT * FROM Users WHERE id = ?",
        [userId]
      );
      console.log(updatedUser);
      res.status(200).json({ success: true, user: updatedUser[0] });
    } catch (error) {
      if (req.file) fs.unlink(`uploads/${req.file.filename}`, () => {});
      return next(new ErrorHandler(error.message, 400));
    }
  })
);
// --------------------- LOGIN USER ---------------------
router.post(
  "/login-user",
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return next(new ErrorHandler("Please provide all the fields!", 400));
      }

      // Prevent admin emails from logging in as regular users
      if (email && email.endsWith("@hyperlocal.com")) {
        return next(
          new ErrorHandler("Use admin login for @hyperlocal.com emails", 400)
        );
      }

      const [users] = await pool.query("SELECT * FROM Users WHERE email = ?", [
        email,
      ]);
      if (users.length === 0) {
        return next(new ErrorHandler("User doesn't exist!", 400));
      }

      const user = users[0];
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return next(new ErrorHandler("Invalid credentials", 400));
      }

      sendToken(user, 201, res);
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

// --------------------- ACTIVATE USER (if needed for email verification) ---------------------
router.post(
  "/activation",
  catchAsyncErrors(async (req, res, next) => {
    try {
      const { activation_token } = req.body;

      // Verify the token
      const decoded = jwt.verify(activation_token, process.env.JWT_SECRET_KEY);

      // Check if user exists
      const [users] = await pool.query("SELECT * FROM Users WHERE id = ?", [
        decoded.id,
      ]);
      if (users.length === 0) {
        return next(new ErrorHandler("User doesn't exist!", 400));
      }

      // User is already created, just send token to log them in
      sendToken(users[0], 201, res);
    } catch (error) {
      return next(new ErrorHandler(error.message, 400));
    }
  })
);

// --------------------- GET USER INFO ---------------------
router.get(
  "/getuser",
  isAuthenticated,
  catchAsyncErrors(async (req, res, next) => {
    const [users] = await pool.query("SELECT * FROM Users WHERE id = ?", [
      req.user.id,
    ]);
    if (users.length === 0) {
      return next(new ErrorHandler("User doesn't exist", 400));
    }
    res.status(200).json({ success: true, user: users[0] });
  })
);

// --------------------- GET USER INFO BY ID ---------------------
router.get(
  "/user-info/:id",
  isAuthenticated,
  catchAsyncErrors(async (req, res, next) => {
    const userId = req.params.id;
    const [users] = await pool.query("SELECT * FROM Users WHERE id = ?", [
      userId,
    ]);
    if (users.length === 0) {
      return next(new ErrorHandler("User doesn't exist", 404));
    }
    res.status(200).json({ success: true, user: users[0] });
  })
);

// --------------------- LOGOUT USER ---------------------
router.get("/logout", (req, res) => {
  res.cookie("token", null, { expires: new Date(Date.now()), httpOnly: true });
  res.status(201).json({ success: true, message: "Log out successful!" });
});

// --------------------- GET ALL USERS (ADMIN) ---------------------
router.get(
  "/admin-all-users",
  isAdminAuthenticatedMiddleware,
  catchAsyncErrors(async (req, res, next) => {
    try {
      const [users] = await pool.query(
        "SELECT * FROM Users ORDER BY createdAt DESC"
      );
      res.status(200).json({
        success: true,
        users,
      });
    } catch (error) {
      return next(new ErrorHandler(error.message, 500));
    }
  })
);

///user nearby shops
// router.get("/nearby-shops/:userId", async (req, res) => {
//   const { userId } = req.params;

//   try {
//     // Fetch user location
//     const [users] = await pool.query(
//       "SELECT latitude, longitude FROM users WHERE id = ?",
//       [userId]
//     );

//     if (users.length === 0) {
//       return res.status(404).json({ message: "User not found" });
//     }

//     const { latitude, longitude } = users[0];

//     // Query nearby shops within 20 km
//     const [shops] = await pool.query(
//       `
//       SELECT
//         id, name, address, latitude, longitude,
//         (6371 * ACOS(
//             COS(RADIANS(?)) * COS(RADIANS(latitude)) *
//             COS(RADIANS(longitude) - RADIANS(?)) +
//             SIN(RADIANS(?)) * SIN(RADIANS(latitude))
//         )) AS distance
//       FROM shops
//       HAVING distance < 20
//       ORDER BY distance;
//       `,
//       [latitude, longitude, latitude]
//     );

//     res.json({ success: true, shops });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ message: "Error fetching nearby shops" });
//   }
// });
// nearby-shops route — improved + robust
router.get("/nearby-shops/:userId", async (req, res) => {
  const { userId } = req.params;
  const radiusKm = Number(req.query.radius ?? 20);

  try {
    // Get user coordinates
    const [users] = await pool.query(
      "SELECT latitude, longitude FROM users WHERE id = ?",
      [userId]
    );

    if (users.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const { latitude, longitude } = users[0];

    if (latitude == null || longitude == null) {
      return res.status(400).json({
        success: false,
        message:
          "User location not set. Please update your zipcode/address in profile.",
      });
    }

    // ✅ Fetch only shops that have valid lat/lon and are within the given radius
    const sql = `
      SELECT
        id,
        name,
        address,
        latitude,
        longitude,
        (6371 * ACOS(
          LEAST(1, GREATEST(-1,
            COS(RADIANS(?)) * COS(RADIANS(latitude)) *
            COS(RADIANS(longitude) - RADIANS(?)) +
            SIN(RADIANS(?)) * SIN(RADIANS(latitude))
          ))
        )) AS distance
      FROM shops
      WHERE latitude IS NOT NULL 
        AND longitude IS NOT NULL
        AND latitude BETWEEN (? - 1) AND (? + 1)
        AND longitude BETWEEN (? - 1) AND (? + 1)
      HAVING distance < ?
      ORDER BY distance ASC
    `;

    // Parameters ensure both correct calculation and bounding box filter
    const params = [
      latitude,
      longitude,
      latitude,
      latitude,
      latitude,
      longitude,
      longitude,
      radiusKm,
    ];

    const [shops] = await pool.query(sql, params);

    if (shops.length === 0) {
      return res.status(200).json({
        success: true,
        shops: [],
        message: `No shops found within ${radiusKm} km having valid coordinates.`,
      });
    }

    res.json({ success: true, shops });
  } catch (error) {
    console.error("Error in /nearby-shops:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching nearby shops",
    });
  }
});

module.exports = router;
