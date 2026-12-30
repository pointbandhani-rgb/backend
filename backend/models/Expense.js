// Backend / Express API | PROJECT COMMENT: Is file mein MongoDB schema aur database fields rakha gaya hai. | Location: backend/models/Expense.js
const mongoose = require("mongoose");
const schema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            index: true,
        },
        trip: { type: mongoose.Schema.Types.ObjectId, ref: "Trip" },
        title: { type: String, required: true },
        category: {
            type: String,
            enum: [
                "flight",
                "hotel",
                "food",
                "transport",
                "activity",
                "shopping",
                "other",
            ],
            default: "other",
        },
        amount: { type: Number, required: true, min: 0 },
        currency: { type: String, default: "INR" },
        spentAt: { type: Date, default: Date.now },
        note: String,
    },
    { timestamps: true },
);
module.exports = mongoose.model("Expense", schema);
