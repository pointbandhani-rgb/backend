// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/payments.js
const express = require("express");
const crypto = require("crypto");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const { sendPaymentConfirmationEmail } = require("../services/mailer");
const router = express.Router();
const plans = {
    monthly: { amount: 19900, name: "AB Journeys Premium Monthly" },
    yearly: { amount: 199900, name: "AB Journeys Premium Yearly" },
};
router.post("/create-order", protect, async (req, res) => {
    try {
        if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
            res.status(503).json({
                message: "Razorpay credentials are not configured.",
            });
            return;
        }
        const plan = plans[req.body.plan];
        if (!plan) {
            res.status(400).json({
                message: "Choose a valid subscription plan.",
            });
            return;
        }
        const auth = Buffer.from(
            process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET,
        ).toString("base64");
        const response = await fetch("https://api.razorpay.com/v1/orders", {
            method: "POST",
            headers: {
                Authorization: "Basic " + auth,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                amount: plan.amount,
                currency: "INR",
                receipt: "vx_" + Date.now(),
                notes: { userId: String(req.user._id), plan: req.body.plan },
            }),
        });
        const data = await response.json();
        if (!response.ok) {
            res.status(502).json({
                message:
                    data.error?.description ||
                    "Payment order could not be created.",
            });
            return;
        }
        res.json({
            order: data,
            keyId: process.env.RAZORPAY_KEY_ID,
            plan: req.body.plan,
            name: plan.name,
        });
    }

    catch (error) {
        res.status(502).json({ message: "Payment service unavailable." });
    }
});
router.post("/verify", protect, async (req, res) => {
    try {
        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
            plan,
        } = req.body;
        if (
            !plans[plan] ||
            !razorpay_order_id ||
            !razorpay_payment_id ||
            !razorpay_signature
        ) {
            res.status(400).json({
                message: "Payment verification details are incomplete.",
            });
            return;
        }
        const expected = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
            .update(razorpay_order_id + "|" + razorpay_payment_id)
            .digest("hex");
        if (
            Buffer.byteLength(expected) !==
                Buffer.byteLength(razorpay_signature) ||
            !crypto.timingSafeEqual(
                Buffer.from(expected),
                Buffer.from(razorpay_signature),
            )
        ) {
            res.status(400).json({
                message: "Payment signature verification failed.",
            });
            return;
        }
        const auth = Buffer.from(
            process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET,
        ).toString("base64");
        const orderResponse = await fetch(
            "https://api.razorpay.com/v1/orders/" +
                encodeURIComponent(razorpay_order_id),
            { headers: { Authorization: "Basic " + auth } },
        );
        const order = await orderResponse.json();
        if (
            !orderResponse.ok ||
            String(order.notes?.userId) !== String(req.user._id) ||
            order.notes?.plan !== plan ||
            order.status !== "paid"
        ) {
            res.status(400).json({
                message:
                    "This payment order does not match your account or is not paid.",
            });
            return;
        }
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + (plan === "yearly" ? 365 : 30));
        const user = await User.findOneAndUpdate(
            { _id: req.user._id },
            {
                $set: {
                    subscription: {
                        plan,
                        status: "active",
                        paymentId: razorpay_payment_id,
                        expiresAt,
                    },
                },
            },
            { new: true },
        );
        let emailSent = false;
        try {
            emailSent = await sendPaymentConfirmationEmail(user, {
                plan,
                amount: Number(order.amount || 0),
                paymentId: razorpay_payment_id,
                orderId: razorpay_order_id,
                expiresAt,
            });
        }
        catch (mailError) {
            console.error("Payment confirmation email failed:", mailError.message);
        }
        res.json({
            message: "Payment verified. Premium activated.",
            subscription: user.subscription,
            emailSent,
        });
    }

    catch (error) {
        res.status(500).json({ message: "Could not verify payment." });
    }
});
module.exports = router;
