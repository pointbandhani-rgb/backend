// Backend / Express API | PROJECT COMMENT: Is file mein RAG document search aur AI document processing rakha gaya hai. | Location: backend/rag/services/PDFService.js

const pdfParse = require('pdf-parse');
const fs = require('fs');

const PDFService = {

    extractText: async (filePath) => {

        const buffer = fs.readFileSync(filePath);

        const pdfData = await pdfParse(buffer);

        return pdfData.text;

    },

    createChunks: (text, chunkSize = 1000, overlap = 150) => {

        const cleanText = text
            .replace(/\s+/g, ' ')
            .trim();

        const chunks = [];

        let start = 0;

        while (start < cleanText.length) {

            const end = Math.min(
                start + chunkSize,
                cleanText.length
            );

            const chunk = cleanText.slice(start, end);

            if (chunk.trim()) {
                chunks.push(chunk.trim());
            }

            if (end === cleanText.length) break;

            start = end - overlap;

        }

        return chunks;

    }

};

module.exports = { PDFService };
