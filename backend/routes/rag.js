// Backend / Express API | PROJECT COMMENT: Is file mein API endpoints aur HTTP request/response handling rakha gaya hai. | Location: backend/routes/rag.js
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { protect } = require('../middleware/auth');
const { RagController } = require('../rag/controllers/RagController');

const router = express.Router();

const uploadPath = path.join(__dirname, '../rag/uploads');

if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadPath);
    },

    filename: function (req, file, cb) {
        const safeName = file.originalname.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
        cb(null, Date.now() + '-' + safeName);
    }
});

const fileFilter = (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
        cb(null, true);
    } else {
        cb(new Error('Only PDF files are allowed'), false);
    }
};

const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 15 * 1024 * 1024 }
});

// multer ke errors ko JSON me convert karta hai
function uploadPdf(req, res, next) {
    upload.single('pdf')(req, res, function (error) {
        if (error) {
            res.status(400).json({ status: false, message: error.message });
            return;
        }
        next();
    });
}

router.post('/pdf', protect, uploadPdf, RagController.pdfCreate);
router.post('/ask', protect, RagController.ask);
router.get('/documents', protect, RagController.listDocuments);
router.delete('/documents/:documentId', protect, RagController.deleteDocument);

module.exports = router;
