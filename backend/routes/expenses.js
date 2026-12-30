// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/expenses.js
const express = require("express");
const Expense = require("../models/Expense");
const { protect } = require("../middleware/auth");
const router = express.Router();
router.get("/", protect, async (req, res) => {
    try {
        const expenses = await Expense.find({ user: req.user._id }).sort({
            spentAt: -1,
        });
        res.json({ expenses });
    }

    catch (error) {
        res.status(500).json({ message: "Could not load expenses." });
    }
});
router.post("/", protect, async (req, res) => {
    try {
        const { title, category, amount, currency, note } = req.body;
        if (!title || amount === undefined || Number(amount) < 0) {
            res.status(400).json({
                message: "A title and valid amount are required.",
            });
            return;
        }
        const expense = await Expense.create({
            user: req.user._id,
            title,
            category,
            amount: Number(amount),
            currency,
            note,
        });
        res.status(201).json({ expense });
    }

    catch (error) {
        res.status(500).json({ message: "Could not save expense." });
    }
});
module.exports = router;
