// Backend / Express API | PROJECT COMMENT: Is file mein MongoDB schema aur database fields rakha gaya hai. | Location: backend/models/SeoPage.js
const mongoose = require("mongoose");

const schema = new mongoose.Schema(
    {
        path: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },
        label: {
            type: String,
            default: ""
        },
        metaTitle: {
            type: String,
            default: "",
            trim: true,
            maxlength: 120
        },
        metaDescription: {
            type: String,
            default: "",
            trim: true,
            maxlength: 320
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("SeoPage", schema);
