// Backend / Express API | PROJECT COMMENT: Is file mein authentication, authorization ya request middleware rakha gaya hai. | Location: backend/middleware/adminAuth.js
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

// Do text barabar hain ya nahi (safe tareeke se)
function sameText(first, second) {
    const a = crypto.createHash("sha256").update(String(first)).digest();
    const b = crypto.createHash("sha256").update(String(second)).digest();

    return crypto.timingSafeEqual(a, b);
}

// .env ke ADMIN_EMAIL aur ADMIN_PASSWORD se match karta hai
function checkAdminLogin(email, password) {
    const adminEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const adminPassword = String(process.env.ADMIN_PASSWORD || "");

    if (!adminEmail || !adminPassword) {
        return "not_configured";
    }

    const emailOk = sameText(String(email || "").trim().toLowerCase(), adminEmail);
    const passwordOk = sameText(password || "", adminPassword);

    if (emailOk && passwordOk) {
        return "ok";
    }

    return "wrong";
}

function makeAdminToken(email) {
    return jwt.sign({ admin: true, email: email }, process.env.JWT_SECRET, { expiresIn: "12h" });
}

function setAdminCookie(res, token) {
    const sameSite = String(process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === "production" ? "none" : "lax")).toLowerCase();
    res.cookie("admin_token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production" || sameSite === "none",
        sameSite: sameSite,
        maxAge: 12 * 60 * 60 * 1000
    });
}

// Har admin route par ye check chalta hai
function adminAuth(req, res, next) {
    try {
        const token = req.cookies.admin_token;

        if (!token) {
            res.status(401).json({ message: "Please sign in as administrator." });
            return;
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (!decoded.admin) {
            res.status(403).json({ message: "Administrator access required." });
            return;
        }

        req.admin = { email: decoded.email };
        next();
    }
    catch (error) {
        res.status(401).json({ message: "Admin session expired. Please sign in again." });
    }
}

module.exports = { adminAuth, checkAdminLogin, makeAdminToken, setAdminCookie };
