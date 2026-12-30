// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/trips.js
const express = require("express");
const Trip = require("../models/Trip");
const { protect } = require("../middleware/auth");
const router = express.Router();
router.get("/", protect, async (req, res) => {
    try {
        const trips = await Trip.find({ user: req.user._id }).sort({
            createdAt: -1,
        });
        res.json({ trips });
    }

    catch (error) {
        res.status(500).json({ message: "Could not load trips." });
    }
});
router.post("/", protect, async (req, res) => {
    try {
        const {
            title,
            destination,
            origin,
            startDate,
            endDate,
            budget,
            currency,
            travelers,
            itinerary,
        } = req.body;
        if (!destination) {
            res.status(400).json({ message: "Destination is required." });
            return;
        }
        const trip = await Trip.create({
            user: req.user._id,
            title: title || destination,
            destination,
            origin,
            startDate,
            endDate,
            budget,
            currency,
            travelers,
            itinerary,
        });
        res.status(201).json({ trip });
    }

    catch (error) {
        res.status(500).json({ message: "Could not save trip." });
    }
});
module.exports = router;
