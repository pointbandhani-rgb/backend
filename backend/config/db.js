// Backend / Express API | PROJECT COMMENT: Is file mein database ya external configuration rakha gaya hai. | Location: backend/config/db.js
const mongoose = require("mongoose");
async function connectDB() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");
}
module.exports = connectDB;
