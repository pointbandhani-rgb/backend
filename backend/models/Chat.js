// Backend / Express API | PROJECT COMMENT: Is file mein MongoDB schema aur database fields rakha gaya hai. | Location: backend/models/Chat.js
const mongoose = require("mongoose");
const schema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            index: true,
        },
        title: { type: String, default: "New travel chat" },
        messages: { type: Array, default: [] },
    },
    { timestamps: true },
);
module.exports = mongoose.model("Chat", schema);
