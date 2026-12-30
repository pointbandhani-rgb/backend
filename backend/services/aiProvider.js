// Backend / Express API | PROJECT COMMENT: Is file mein external service, mailer, AI, ya reusable backend service rakha gaya hai. | Location: backend/services/aiProvider.js
async function askAI(messages, systemPrompt) {
    if (!process.env.GROQ_API_KEY) {
        return {
            configured: false,
            answer: "AI provider is not configured yet. Add GROQ_API_KEY to backend/.env to enable personalized responses. This fallback is setup guidance, not a generated itinerary.",
        };
    }
    const response = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
            method: "POST",
            headers: {
                Authorization: "Bearer " + process.env.GROQ_API_KEY,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
                messages: [
                    { role: "system", content: systemPrompt },
                    ...messages,
                ],
                temperature: 0.5,
            }),
        },
    );
    const data = await response.json();
    if (!response.ok) {
        const error = new Error("AI provider request failed");
        error.status = 502;
        throw error;
    }
    return {
        configured: true,
        answer:
            data.choices?.[0]?.message?.content ||
            "The AI provider returned an empty response.",
    };
}
module.exports = { askAI };
