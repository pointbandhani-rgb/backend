// Backend / Express API | PROJECT COMMENT: Is file mein authentication, authorization ya request middleware rakha gaya hai. | Location: backend/middleware/auth.js
const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function protect(req, res, next) {
    try {
        const token = req.cookies.token;

        if (!token) {
            res.status(401).json({ message: "Please sign in first." });
            return;
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);

        if (!user) {
            res.status(401).json({ message: "Account not found." });
            return;
        }

        if (user.status === "blocked") {
            res.status(403).json({ message: "This account has been blocked. Please contact support." });
            return;
        }

        req.user = user;
        next();
    }
    catch (error) {
        res.status(401).json({ message: "Session expired. Please sign in again." });
    }
}

async function optionalProtect(req, res, next) {
    try {
        const token = req.cookies && req.cookies.token;
        if (!token) {
            next();
            return;
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id);
        if (user && user.status !== "blocked") {
            req.user = user;
        }
        next();
    }
    catch (error) {
        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError" ||
            error.name === "NotBeforeError"
        ) {
            next();
            return;
        }
        next(error);
    }
}

function adminOnly(req, res, next) {
    if (req.user && req.user.role === "admin" && req.user.email === process.env.ADMIN_EMAIL) {
        next();
    }
    else {
        res.status(403).json({ message: "Administrator access required." });
    }
}

module.exports = { protect, optionalProtect, adminOnly };
