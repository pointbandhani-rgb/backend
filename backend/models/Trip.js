// Backend / Express API | PROJECT COMMENT: Is file mein MongoDB schema aur database fields rakha gaya hai. | Location: backend/models/Trip.js
const mongoose = require("mongoose");
const schema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            index: true,
        },
        title: { type: String, required: true },
        origin: String,
        destination: { type: String, required: true },
        startDate: Date,
        endDate: Date,
        budget: Number,
        currency: { type: String, default: "INR" },
        travelers: Number,
        travelStyle: String,
        itinerary: { type: Array, default: [] },
        packingList: { type: Array, default: [] },
        status: {
            type: String,
            enum: ["draft", "planned", "completed", "cancelled"],
            default: "draft",
        },
    },
    { timestamps: true },
);
module.exports = mongoose.model("Trip", schema);
