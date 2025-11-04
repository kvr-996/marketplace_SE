// backend/routes/paymentRoute.js
const express = require("express");
const router = express.Router();
const catchAsyncErrors = require("../middleware/catchAsyncErrors");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

// ✅ Create Payment Intent
router.post(
  "/process",
  catchAsyncErrors(async (req, res, next) => {
    let { amount } = req.body;

    // ✅ Ensure amount is at least ₹50 (Stripe minimum)
    if (amount < 5000) {
      amount = 5000; // 5000 paise = ₹50
    }

    const myPayment = await stripe.paymentIntents.create({
      amount: Math.round(amount), // in paise
      currency: "inr",
      metadata: { company: "Omprakash" },
    });

    res.status(200).json({
      success: true,
      client_secret: myPayment.client_secret,
    });
  })
);

// ✅ Get Stripe Public Key
router.get(
  "/stripeapikey",
  catchAsyncErrors(async (req, res, next) => {
    res.status(200).json({ stripeApikey: process.env.STRIPE_API_KEY });
  })
);

module.exports = router;
