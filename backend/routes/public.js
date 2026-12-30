// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/public.js
const express = require("express");
const SeoPage = require("../models/SeoPage");

const router = express.Router();

// Website har page ke liye yahan se meta title aur meta description leti hai.
// GET /api/public/seo?path=/about
router.get("/seo", async (req, res) => {
    try {
        const path = String(req.query.path || "/");
        const page = await SeoPage.findOne({ path: path }).select("metaTitle metaDescription");

        if (!page) {
            res.json({ found: false });
            return;
        }

        res.json({
            found: true,
            metaTitle: page.metaTitle,
            metaDescription: page.metaDescription
        });
    }
    catch (error) {
        res.status(500).json({ found: false });
    }
});

module.exports = router;
