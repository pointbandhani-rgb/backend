// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/admin.js
const express = require("express");
const AdminProfile = require("../models/AdminProfile");
const User = require("../models/User");
const Trip = require("../models/Trip");
const Booking = require("../models/Booking");
const SeoPage = require("../models/SeoPage");
const ContactMessage = require("../models/ContactMessage");
const ActivityLog = require("../models/ActivityLog");
const defaultSeoPages = require("../data/defaultSeoPages");
const { adminAuth, checkAdminLogin, makeAdminToken, setAdminCookie } = require("../middleware/adminAuth");

const router = express.Router();

/* ---------------- ADMIN LOGIN (email aur password .env se) ---------------- */

router.post("/login", (req, res) => {
    try {
        const result = checkAdminLogin(req.body.email, req.body.password);

        if (result === "not_configured") {
            res.status(500).json({ message: "ADMIN_EMAIL and ADMIN_PASSWORD are not set in backend/.env" });
            return;
        }

        if (result === "wrong") {
            res.status(401).json({ message: "Invalid admin email or password." });
            return;
        }

        const email = String(req.body.email).trim().toLowerCase();

        setAdminCookie(res, makeAdminToken(email));
        res.json({ message: "Welcome, admin.", admin: { email: email } });
    }
    catch (error) {
        res.status(500).json({ message: "Admin login failed." });
    }
});

router.post("/logout", (req, res) => {
    const sameSite = String(process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === "production" ? "none" : "lax")).toLowerCase();
    res.clearCookie("admin_token", {
        httpOnly: true,
        sameSite: sameSite,
        secure: process.env.NODE_ENV === "production" || sameSite === "none"
    });

    res.json({ message: "Signed out." });
});

// Har admin route par pehle admin login check
router.use(adminAuth);

router.get("/session", async (req, res) => {
    try {
        const profile = await AdminProfile.findOne({ email: req.admin.email })
            .select("name avatar")
            .lean();
        res.json({
            admin: {
                ...req.admin,
                name: profile ? profile.name : "",
                avatar: profile ? profile.avatar : "",
            },
        });
    }
    catch (error) {
        console.error("Admin session profile lookup failed:", error.message);
        res.status(500).json({ message: "Could not load admin session." });
    }
});

// Admin ne jo kaam kiya uska record
async function writeLog(req, action, detail) {
    try {
        await ActivityLog.create({
            adminEmail: req.admin.email,
            action: action,
            detail: detail
        });
    }
    catch (error) {
        console.log("Activity log failed: " + error.message);
    }
}

function adminProfileData(profile, email) {
    return {
        email: email,
        role: "Administrator",
        name: profile ? profile.name : "",
        phone: profile ? profile.phone : "",
        jobTitle: profile ? profile.jobTitle : "",
        location: profile ? profile.location : "",
        bio: profile ? profile.bio : "",
        avatar: profile ? profile.avatar : "",
    };
}

function cleanProfileText(value, maxLength) {
    return String(value || "")
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .trim()
        .slice(0, maxLength);
}

router.get("/profile", async (req, res) => {
    try {
        const profile = await AdminProfile.findOne({ email: req.admin.email }).lean();
        res.json({ profile: adminProfileData(profile, req.admin.email) });
    }
    catch (error) {
        console.error("Admin profile load failed:", error.message);
        res.status(500).json({ message: "Could not load admin profile." });
    }
});

router.put("/profile", async (req, res) => {
    const body = req.body || {};
    const name = cleanProfileText(body.name, 80);
    const phone = cleanProfileText(body.phone, 30);
    const jobTitle = cleanProfileText(body.jobTitle, 80);
    const location = cleanProfileText(body.location, 120);
    const bio = cleanProfileText(body.bio, 500);
    const avatar = String(body.avatar || "");
    const phoneDigits = phone.replace(/\D/g, "");

    if (!name) {
        res.status(400).json({ message: "Admin name is required." });
        return;
    }
    if (
        phone &&
        (!/^[+0-9 ()-]+$/.test(phone) ||
            phoneDigits.length < 6 ||
            phoneDigits.length > 15)
    ) {
        res.status(400).json({ message: "Enter a valid phone number." });
        return;
    }
    if (
        avatar &&
        (!/^data:image\/(?:jpeg|png|webp);base64,/.test(avatar) ||
            avatar.length > 600000)
    ) {
        res.status(400).json({ message: "Profile photo must be JPG, PNG or WebP and under 600 KB." });
        return;
    }

    try {
        const profile = await AdminProfile.findOneAndUpdate(
            { email: req.admin.email },
            {
                $set: {
                    email: req.admin.email,
                    name: name,
                    phone: phone,
                    jobTitle: jobTitle,
                    location: location,
                    bio: bio,
                    avatar: avatar,
                },
            },
            { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
        ).lean();
        await writeLog(req, "Admin profile updated", "Administrator profile details");
        res.json({ message: "Admin profile saved.", profile: adminProfileData(profile, req.admin.email) });
    }
    catch (error) {
        console.error("Admin profile update failed:", error.message);
        res.status(500).json({ message: "Could not save admin profile." });
    }
});

// Page number aur limit ko safe number banata hai
function readPaging(query) {
    let page = Number(query.page);
    let limit = Number(query.limit);

    if (!page || page < 1) {
        page = 1;
    }

    if (!limit || limit < 1 || limit > 50) {
        limit = 10;
    }

    return { page: page, limit: limit };
}

// Search text ko regex me safe banata hai
function safeRegex(text) {
    return new RegExp(String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

/* ---------------- OVERVIEW ---------------- */

router.get("/overview", async (req, res) => {
    try {
        const users = await User.countDocuments();
        const blockedUsers = await User.countDocuments({ status: "blocked" });
        const members = await User.countDocuments({ "subscription.status": "active" });
        const trips = await Trip.countDocuments();
        const bookings = await Booking.countDocuments();
        const newMessages = await ContactMessage.countDocuments({ status: "new" });
        const seoPages = await SeoPage.countDocuments();

        const bookingStatus = {
            requested: await Booking.countDocuments({ status: "requested" }),
            pending_provider: await Booking.countDocuments({ status: "pending_provider" }),
            confirmed: await Booking.countDocuments({ status: "confirmed" }),
            cancelled: await Booking.countDocuments({ status: "cancelled" }),
            failed: await Booking.countDocuments({ status: "failed" })
        };

        const recentUsers = await User.find().select("name email createdAt status").sort({ createdAt: -1 }).limit(5);
        const recentBookings = await Booking.find().populate("user", "name email").sort({ createdAt: -1 }).limit(5);

        res.json({
            users,
            blockedUsers,
            members,
            trips,
            bookings,
            newMessages,
            seoPages,
            bookingStatus,
            recentUsers,
            recentBookings
        });
    }
    catch (error) {
        res.status(500).json({ message: "Admin metrics unavailable." });
    }
});

/* ---------------- USERS ---------------- */

router.get("/users", async (req, res) => {
    try {
        const paging = readPaging(req.query);
        const filter = {};

        if (req.query.search) {
            const regex = safeRegex(req.query.search);
            filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
        }

        if (req.query.status === "active" || req.query.status === "blocked") {
            filter.status = req.query.status;
        }

        const total = await User.countDocuments(filter);
        const users = await User.find(filter)
            .select("-password")
            .sort({ createdAt: -1 })
            .skip((paging.page - 1) * paging.limit)
            .limit(paging.limit);

        res.json({
            users: users,
            total: total,
            page: paging.page,
            pages: Math.ceil(total / paging.limit)
        });
    }
    catch (error) {
        res.status(500).json({ message: "Could not load users." });
    }
});

router.patch("/users/:id", async (req, res) => {
    try {
        const changes = {};

        if (req.body.status === "active" || req.body.status === "blocked") {
            changes.status = req.body.status;
        }

        const target = await User.findById(req.params.id);

        if (!target) {
            res.status(404).json({ message: "User not found." });
            return;
        }

        if (target.email === process.env.ADMIN_EMAIL) {
            res.status(400).json({ message: "The main admin account cannot be changed here." });
            return;
        }

        const user = await User.findOneAndUpdate(
            { _id: req.params.id },
            { $set: changes },
            { new: true }
        ).select("-password");

        await writeLog(req, "User " + changes.status, user.email);

        res.json({ message: "User updated.", user: user });
    }
    catch (error) {
        res.status(500).json({ message: "Could not update user." });
    }
});

router.delete("/users/:id", async (req, res) => {
    try {
        const target = await User.findById(req.params.id);

        if (!target) {
            res.status(404).json({ message: "User not found." });
            return;
        }

        if (target.email === process.env.ADMIN_EMAIL) {
            res.status(400).json({ message: "The main admin account cannot be deleted." });
            return;
        }

        await User.deleteOne({ _id: req.params.id });
        await writeLog(req, "User deleted", target.email);

        res.json({ message: "User deleted." });
    }
    catch (error) {
        res.status(500).json({ message: "Could not delete user." });
    }
});

/* ---------------- BOOKINGS ---------------- */

router.get("/bookings", async (req, res) => {
    try {
        const paging = readPaging(req.query);
        const filter = {};

        if (req.query.status) {
            filter.status = req.query.status;
        }

        if (req.query.kind) {
            filter.kind = req.query.kind;
        }

        if (req.query.search) {
            const regex = safeRegex(req.query.search);
            filter.$or = [{ name: regex }, { email: regex }, { destination: regex }];
        }

        const total = await Booking.countDocuments(filter);
        const bookings = await Booking.find(filter)
            .populate("user", "name email")
            .sort({ createdAt: -1 })
            .skip((paging.page - 1) * paging.limit)
            .limit(paging.limit);

        res.json({
            bookings: bookings,
            total: total,
            page: paging.page,
            pages: Math.ceil(total / paging.limit)
        });
    }
    catch (error) {
        res.status(500).json({ message: "Could not load bookings." });
    }
});

router.patch("/bookings/:id", async (req, res) => {
    try {
        const allowed = ["requested", "pending_provider", "confirmed", "cancelled", "failed"];

        if (!allowed.includes(req.body.status)) {
            res.status(400).json({ message: "Invalid status." });
            return;
        }

        const booking = await Booking.findOneAndUpdate(
            { _id: req.params.id },
            { $set: { status: req.body.status } },
            { new: true }
        );

        if (!booking) {
            res.status(404).json({ message: "Booking not found." });
            return;
        }

        await writeLog(req, "Booking " + req.body.status, String(booking._id));

        res.json({ message: "Booking updated.", booking: booking });
    }
    catch (error) {
        res.status(500).json({ message: "Could not update booking." });
    }
});

// Ek saath bahut bookings ka status badalna
router.patch("/bookings", async (req, res) => {
    try {
        const allowed = ["requested", "pending_provider", "confirmed", "cancelled", "failed"];
        const ids = req.body.ids;

        if (!Array.isArray(ids) || ids.length === 0 || !allowed.includes(req.body.status)) {
            res.status(400).json({ message: "Choose bookings and a valid status." });
            return;
        }

        const result = await Booking.updateMany(
            { _id: { $in: ids } },
            { $set: { status: req.body.status } }
        );

        await writeLog(req, "Bulk booking " + req.body.status, ids.length + " bookings");

        res.json({ message: result.modifiedCount + " bookings updated." });
    }
    catch (error) {
        res.status(500).json({ message: "Could not update bookings." });
    }
});

/* ---------------- MESSAGES (contact form inbox) ---------------- */

router.get("/messages", async (req, res) => {
    try {
        const paging = readPaging(req.query);
        const filter = {};

        if (req.query.status) {
            filter.status = req.query.status;
        }

        const total = await ContactMessage.countDocuments(filter);
        const messages = await ContactMessage.find(filter)
            .sort({ createdAt: -1 })
            .skip((paging.page - 1) * paging.limit)
            .limit(paging.limit);

        res.json({
            messages: messages,
            total: total,
            page: paging.page,
            pages: Math.ceil(total / paging.limit)
        });
    }
    catch (error) {
        res.status(500).json({ message: "Could not load messages." });
    }
});

router.patch("/messages/:id", async (req, res) => {
    try {
        const allowed = ["new", "read", "replied", "archived"];

        if (!allowed.includes(req.body.status)) {
            res.status(400).json({ message: "Invalid status." });
            return;
        }

        const message = await ContactMessage.findOneAndUpdate(
            { _id: req.params.id },
            { $set: { status: req.body.status } },
            { new: true }
        );

        res.json({ message: "Message updated.", item: message });
    }
    catch (error) {
        res.status(500).json({ message: "Could not update message." });
    }
});

router.delete("/messages/:id", async (req, res) => {
    try {
        await ContactMessage.deleteOne({ _id: req.params.id });
        await writeLog(req, "Message deleted", req.params.id);

        res.json({ message: "Message deleted." });
    }
    catch (error) {
        res.status(500).json({ message: "Could not delete message." });
    }
});

/* ---------------- SEO MANAGER (sirf meta title + meta description) ---------------- */

router.get("/seo", async (req, res) => {
    try {
        const pages = await SeoPage.find().sort({ path: 1 });
        res.json({ pages: pages });
    }
    catch (error) {
        res.status(500).json({ message: "Could not load SEO pages." });
    }
});

// Jo pages abhi database me nahi hain unhe default title/description ke saath jodta hai
router.post("/seo/sync", async (req, res) => {
    try {
        const saved = await SeoPage.find().select("path");
        const savedPaths = saved.map(item => item.path);
        const missing = defaultSeoPages.filter(item => !savedPaths.includes(item.path));

        if (missing.length > 0) {
            await SeoPage.insertMany(missing);
        }

        await writeLog(req, "SEO pages synced", missing.length + " pages added");

        res.json({ message: missing.length + " pages added.", added: missing.length });
    }
    catch (error) {
        res.status(500).json({ message: "Could not sync SEO pages." });
    }
});

// Naya page (custom path) jodna
router.post("/seo", async (req, res) => {
    try {
        let path = String(req.body.path || "").trim();

        if (!path) {
            res.status(400).json({ message: "Page path is required, for example /about" });
            return;
        }

        if (path.charAt(0) !== "/") {
            path = "/" + path;
        }

        const exists = await SeoPage.findOne({ path: path });

        if (exists) {
            res.status(409).json({ message: "This page already exists." });
            return;
        }

        const page = await SeoPage.create({
            path: path,
            label: String(req.body.label || path).slice(0, 80),
            metaTitle: String(req.body.metaTitle || "").slice(0, 120),
            metaDescription: String(req.body.metaDescription || "").slice(0, 320)
        });

        await writeLog(req, "SEO page added", path);

        res.json({ message: "Page added.", page: page });
    }
    catch (error) {
        res.status(500).json({ message: "Could not add page." });
    }
});

router.put("/seo/:id", async (req, res) => {
    try {
        const page = await SeoPage.findOneAndUpdate(
            { _id: req.params.id },
            {
                $set: {
                    metaTitle: String(req.body.metaTitle || "").slice(0, 120),
                    metaDescription: String(req.body.metaDescription || "").slice(0, 320)
                }
            },
            { new: true }
        );

        if (!page) {
            res.status(404).json({ message: "Page not found." });
            return;
        }

        await writeLog(req, "SEO updated", page.path);

        res.json({ message: "SEO saved.", page: page });
    }
    catch (error) {
        res.status(500).json({ message: "Could not save SEO." });
    }
});

router.delete("/seo/:id", async (req, res) => {
    try {
        const page = await SeoPage.findOneAndDelete({ _id: req.params.id });

        if (page) {
            await writeLog(req, "SEO page removed", page.path);
        }

        res.json({ message: "Page removed." });
    }
    catch (error) {
        res.status(500).json({ message: "Could not remove page." });
    }
});

/* ---------------- ACTIVITY LOG ---------------- */

router.get("/activity", async (req, res) => {
    try {
        const paging = readPaging(req.query);
        const total = await ActivityLog.countDocuments();
        const logs = await ActivityLog.find()
            .sort({ createdAt: -1 })
            .skip((paging.page - 1) * paging.limit)
            .limit(paging.limit);

        res.json({
            logs: logs,
            total: total,
            page: paging.page,
            pages: Math.ceil(total / paging.limit)
        });
    }
    catch (error) {
        res.status(500).json({ message: "Could not load activity." });
    }
});

module.exports = router;
