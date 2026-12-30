// Backend / Express API | PROJECT COMMENT: Is file mein MongoDB schema aur database fields rakha gaya hai. | Location: backend/models/Journal.js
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
        body: String,
        location: String,
        media: [String],
        visitedAt: Date,
    },
    { timestamps: true },
);
module.exports = mongoose.model("Journal", schema);
