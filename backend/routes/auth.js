// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/auth.js
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const { sendWelcomeEmail } = require("../services/mailer");

const router = express.Router();

function tokenFor(user) {
    return jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function setToken(res, token) {
    const sameSite = String(process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === "production" ? "none" : "lax")).toLowerCase();
    res.cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production" || sameSite === "none",
        sameSite: sameSite,
        maxAge: 7 * 24 * 60 * 60 * 1000
    });
}

router.post("/register", async (req, res) => {
    try {
        const { name, email, password, phone, countryCode } = req.body;

        if (!name || !email || !password) {
            res.status(400).json({ message: "Complete all required fields." });
            return;
        }

        if (phone && !/^\d{6,14}$/.test(String(phone))) {
            res.status(400).json({ message: "Enter a valid phone number (digits only)." });
            return;
        }

        if (countryCode && !/^\+\d{1,4}$/.test(String(countryCode))) {
            res.status(400).json({ message: "Invalid country code." });
            return;
        }

        if (password.length < 8) {
            res.status(400).json({ message: "Use at least 8 characters for your password." });
            return;
        }

        const found = await User.findOne({ email: email.toLowerCase() });

        if (found) {
            res.status(409).json({ message: "An account already exists for this email." });
            return;
        }

        let role = "user";

        if (email.toLowerCase() === String(process.env.ADMIN_EMAIL || "").toLowerCase()) {
            role = "admin";
        }

        const user = await User.create({
            name: name,
            email: email,
            password: await bcrypt.hash(password, 12),
            phone: phone ? String(phone) : "",
            countryCode: phone ? String(countryCode || "") : "",
            role: role
        });

        // Welcome email peeche se jati hai, register ko rokti nahi
        sendWelcomeEmail(user).then((sent) => {
            console.log(sent ? "Welcome email sent to " + user.email : "Welcome email was not sent to " + user.email);
        }).catch((error) => {
            console.error("Welcome email failed for " + user.email + ":", error.message);
        });

        setToken(res, tokenFor(user));

        res.status(201).json({
            message: "Account created.",
            user: { id: user._id, name: user.name, email: user.email }
        });
    }
    catch (error) {
        res.status(500).json({ message: "Registration failed." });
    }
});

router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            res.status(400).json({ message: "Email and password are required." });
            return;
        }

        const found = await User.findOne({ email: email.toLowerCase() });

        if (!found || !await bcrypt.compare(password, found.password)) {
            res.status(401).json({ message: "Invalid email or password." });
            return;
        }

        if (found.status === "blocked") {
            res.status(403).json({ message: "This account has been blocked. Please contact support." });
            return;
        }

        const user = await User.findOneAndUpdate(
            { _id: found._id },
            { $set: { lastLogin: new Date() } },
            { new: true }
        );

        setToken(res, tokenFor(user));

        res.json({
            message: "Welcome back.",
            user: { id: user._id, name: user.name, email: user.email }
        });
    }
    catch (error) {
        res.status(500).json({ message: "Login failed." });
    }
});

router.post("/logout", (req, res) => {
    const sameSite = String(process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === "production" ? "none" : "lax")).toLowerCase();
    res.clearCookie("token", {
        httpOnly: true,
        sameSite: sameSite,
        secure: process.env.NODE_ENV === "production" || sameSite === "none"
    });

    res.json({ message: "Signed out." });
});

function publicUser(user) {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        countryCode: user.countryCode,
        avatar: user.avatar || "",
        preferredLanguage: user.preferredLanguage,
        preferredCurrency: user.preferredCurrency
    };
}

router.get("/me", protect, (req, res) => {
    res.json({ user: publicUser(req.user) });
});

// Profile page ka "Save profile" button yahan save karta hai
router.put("/profile", protect, async (req, res) => {
    try {
        const body = req.body;
        const name = String(body.name || "").trim();
        const phone = String(body.phone || "").trim();
        const countryCode = String(body.countryCode || "").trim();
        const avatar = String(body.avatar || "");

        if (!name) {
            res.status(400).json({ message: "Please enter your name." });
            return;
        }

        if (phone && !/^\d{6,14}$/.test(phone)) {
            res.status(400).json({ message: "Enter a valid phone number (digits only)." });
            return;
        }

        if (countryCode && !/^\+\d{1,4}$/.test(countryCode)) {
            res.status(400).json({ message: "Invalid country code." });
            return;
        }

        if (avatar && (!avatar.startsWith("data:image/") || avatar.length > 600000)) {
            res.status(400).json({ message: "Profile photo is invalid or too large." });
            return;
        }

        const user = await User.findOneAndUpdate(
            { _id: req.user._id },
            {
                $set: {
                    name: name,
                    phone: phone,
                    countryCode: phone ? countryCode : "",
                    avatar: avatar,
                    preferredLanguage: String(body.preferredLanguage || "en").slice(0, 10),
                    preferredCurrency: String(body.preferredCurrency || "INR").slice(0, 5)
                }
            },
            { new: true }
        );

        res.json({ message: "Profile saved.", user: publicUser(user) });
    }
    catch (error) {
        res.status(500).json({ message: "Could not save profile." });
    }
});

module.exports = router;
