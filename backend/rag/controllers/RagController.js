// Backend / Express API | PROJECT COMMENT: Is file mein RAG document search aur AI document processing rakha gaya hai. | Location: backend/rag/controllers/RagController.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { PDFService } = require('../services/PDFService');
const { EmbeddingService } = require('../services/EmbeddingService');
const { VectorService } = require('../services/VectorService');
const { askAI } = require('../../services/aiProvider');

const uploadPath = path.join(__dirname, '../uploads');

let RagController = {

    // POST /api/rag/pdf  (form-data: pdf)
    pdfCreate: async (req, res) => {
        try {

            const file = req.file;

            if (!file) {
                return res.status(400).json({
                    status: false,
                    message: "Please upload a PDF file."
                });
            }

            const userId = String(req.user._id);

            // Rag flow
            const PDFText = await PDFService.extractText(file.path);          // pdf to text
            const chunks = PDFService.createChunks(PDFText);                  // text to chunks

            if (chunks.length === 0) {
                fs.unlink(file.path, () => {});
                return res.status(422).json({
                    status: false,
                    message: "This PDF has no readable text (it may be a scanned image)."
                });
            }

            const embeddings = await EmbeddingService.generateMultipleEmbeddings(chunks); // embeddings

            const documentId = crypto.randomUUID();

            const vectorData = chunks.map((chunk, index) => {
                return {
                    userId: userId,
                    documentId: documentId,
                    filename: file.filename,
                    originalName: file.originalname,
                    chunkIndex: index,
                    text: chunk,
                    embeddings: embeddings[index]
                };
            });

            VectorService.saveChunks(vectorData);

            res.status(200).json({
                status: true,
                message: "PDF uploaded and indexed.",
                data: {
                    documentId,
                    originalName: file.originalname,
                    size: file.size,
                    chunks: chunks.length
                }
            });

        }


        catch (error) {
            console.log(error.message);
            res.status(500).json({
                status: false,
                message: "Could not process this PDF.",
                error: error.message
            });
        }
    },

    // POST /api/rag/ask  (json: { question, documentId? })
    ask: async (req, res) => {
        try {

            const question = String(req.body.question || '').trim().slice(0, 2000);
            const documentId = req.body.documentId ? String(req.body.documentId) : null;

            if (!question) {
                return res.status(400).json({
                    status: false,
                    message: "Please type a question."
                });
            }

            const userId = String(req.user._id);

            const questionEmbedding = await EmbeddingService.generateEmbedding(question);

            const matches = VectorService.searchSimilarChunks(questionEmbedding, userId, documentId, 4);

            if (matches.length === 0) {
                return res.status(200).json({
                    status: true,
                    answer: "No document found. Please upload a PDF first.",
                    sources: []
                });
            }

            const context = matches
                .map((item, i) => "[" + (i + 1) + "] (" + item.originalName + ") " + item.text)
                .join("\n\n");

            const systemPrompt =
                "You are AB Journeys document assistant. Answer the user's question ONLY from the document context given below. " +
                "If the answer is not in the context, say clearly that it is not in the uploaded document. " +
                "Do not invent facts. Keep the answer short and clear.\n\nDOCUMENT CONTEXT:\n" + context;

            const result = await askAI([{ role: "user", content: question }], systemPrompt);

            const sources = matches.map(item => {
                return {
                    originalName: item.originalName,
                    chunkIndex: item.chunkIndex,
                    score: Number(item.score.toFixed(3)),
                    text: item.text
                };
            });

            res.status(200).json({
                status: true,
                aiConfigured: result.configured,
                answer: result.answer,
                sources
            });

        }


        catch (error) {
            console.log(error.message);
            res.status(error.status || 500).json({
                status: false,
                message: "Could not answer from the document right now."
            });
        }
    },

    // GET /api/rag/documents
    listDocuments: (req, res) => {
        try {
            const documents = VectorService.listDocuments(String(req.user._id));
            res.status(200).json({ status: true, documents });
        }

        catch (error) {
            res.status(500).json({ status: false, message: "Could not load documents." });
        }
    },

    // DELETE /api/rag/documents/:documentId
    deleteDocument: (req, res) => {
        try {
            const filename = VectorService.deleteDocument(String(req.user._id), req.params.documentId);

            if (!filename) {
                return res.status(404).json({ status: false, message: "Document not found." });
            }

            fs.unlink(path.join(uploadPath, path.basename(filename)), () => {});

            res.status(200).json({ status: true, message: "Document deleted." });
        }

        catch (error) {
            res.status(500).json({ status: false, message: "Could not delete document." });
        }
    }
};

module.exports = { RagController };
