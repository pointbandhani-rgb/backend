// Backend / Express API | PROJECT COMMENT: Is file mein RAG document search aur AI document processing rakha gaya hai. | Location: backend/rag/services/VectorService.js
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, '../database/vectorStore.json');

const VectorService = {

    readData: () => {

        if (!fs.existsSync(DB_PATH)) {
            fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
            fs.writeFileSync(DB_PATH, JSON.stringify([]));
        }

        return JSON.parse(
            fs.readFileSync(DB_PATH, 'utf-8')
        );

    },

    writeData: (data) => {

        fs.writeFileSync(
            DB_PATH,
            JSON.stringify(data),
            'utf-8'
        );

    },

    saveChunks: (newChunks) => {

        const oldData = VectorService.readData();

        const updatedData = [
            ...oldData,
            ...newChunks
        ];

        VectorService.writeData(updatedData);

        return updatedData.length;

    },

    cosineSimilarity: (a, b) => {

        let dotProduct = 0;
        let magnitudeA = 0;
        let magnitudeB = 0;

        for (let i = 0; i < a.length; i++) {

            dotProduct += a[i] * b[i];

            magnitudeA += a[i] * a[i];

            magnitudeB += b[i] * b[i];

        }

        if (!magnitudeA || !magnitudeB) {
            return 0;
        }

        return dotProduct /
            (Math.sqrt(magnitudeA) * Math.sqrt(magnitudeB));

    },

    // userId: sirf usi user ke documents me search hoga
    searchSimilarChunks: (questionEmbedding, userId, documentId, limit = 4) => {

        const data = VectorService.readData();

        const filteredData = data.filter(item => {

            if (item.userId !== userId) return false;

            return !documentId || item.documentId === documentId;

        });

        const results = filteredData.map(item => {

            return {
                ...item,

                score: VectorService.cosineSimilarity(
                    questionEmbedding,
                    item.embeddings
                )

            };

        });

        return results
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);

    },

    // User ke uploaded documents ki list (chunks se unique documents)
    listDocuments: (userId) => {

        const data = VectorService.readData();

        const documents = {};

        data.forEach(item => {

            if (item.userId !== userId) return;

            if (!documents[item.documentId]) {
                documents[item.documentId] = {
                    documentId: item.documentId,
                    originalName: item.originalName,
                    filename: item.filename,
                    chunks: 0
                };
            }

            documents[item.documentId].chunks += 1;

        });

        return Object.values(documents);

    },

    // Ek document ke saare chunks delete karta hai, filename wapas deta hai
    deleteDocument: (userId, documentId) => {

        const data = VectorService.readData();

        const removed = data.filter(item => {
            return item.userId === userId && item.documentId === documentId;
        });

        if (removed.length === 0) return null;

        const remaining = data.filter(item => {
            return !(item.userId === userId && item.documentId === documentId);
        });

        VectorService.writeData(remaining);

        return removed[0].filename;

    }

};

module.exports = { VectorService };
