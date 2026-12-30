// Backend / Express API | PROJECT COMMENT: Is file mein RAG document search aur AI document processing rakha gaya hai. | Location: backend/rag/services/EmbeddingService.js

const { pipeline } = require('@xenova/transformers');

let extractor = null;

const EmbeddingService = {

    loadModel: async () => {

        if (!extractor) {

            console.log("Loading Embedding Model...");

            extractor = await pipeline(
                'feature-extraction',
                'Xenova/all-MiniLM-L6-v2'
            );

            console.log("Embedding Model Loaded");

        }

        return extractor;

    },

    generateEmbedding: async (text) => {

        const model = await EmbeddingService.loadModel();

        const output = await model(text, {
            pooling: 'mean',
            normalize: true
        });

        return output.tolist()[0];

    },

    generateMultipleEmbeddings: async (chunks) => {

        const embeddings = [];

        for (const chunk of chunks) {

            const vector =
                await EmbeddingService.generateEmbedding(chunk);

            embeddings.push(vector);

        }

        return embeddings;

    }

};

module.exports = { EmbeddingService };
