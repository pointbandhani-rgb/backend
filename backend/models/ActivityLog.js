// Backend / Express API | PROJECT COMMENT: Is file mein MongoDB schema aur database fields rakha gaya hai. | Location: backend/models/ActivityLog.js
const mongoose = require("mongoose");

const schema = new mongoose.Schema(
    {
        adminEmail: {
            type: String,
            default: ""
        },
        action: {
            type: String,
            default: ""
        },
        detail: {
            type: String,
            default: ""
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("ActivityLog", schema);
