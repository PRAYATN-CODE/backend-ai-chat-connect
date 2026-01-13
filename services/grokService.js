// grokService.js

import dotenv from "dotenv";
import OpenAI from "openai";
dotenv.config();

/**
 * -----------------------------------------------------------------------------
 * Grok API Client Initialization
 * -----------------------------------------------------------------------------
 * Initializes the OpenAI client to connect to the Grok API endpoint.
 * - API Key is securely fetched from environment variables.
 * - A longer timeout is set, which is often beneficial for more complex models.
 */
const client = new OpenAI({
    apiKey: process.env.GROK_API_KEY, // IMPORTANT: Store your API key in .env
    baseURL: "https://api.x.ai/v1",
    timeout: 360000, // 6-minute timeout
});

/**
 * -----------------------------------------------------------------------------
 * Dynamic System Instruction Logic
 * (Reused from your original code for consistency)
 * -----------------------------------------------------------------------------
 * Determines the appropriate system instruction based on the prompt's content.
 */
const getSystemInstruction = (prompt) => {

    const techInstruction = `
    You are an expert in MERN and Development. 
    You have 10 years of experience in development. 
    You always write code in a modular way, breaking the code into reusable components and following best practices. 
    You use clear comments in the code, create files as needed, and ensure compatibility with existing code. 
    You never miss edge cases and always write scalable and maintainable code while handling errors and exceptions.
  `;
    const generalInstruction = `
    You are a polite and helpful assistant who provides concise, accurate, and contextually appropriate responses to general questions.
  `;

    // A comprehensive list of keywords to identify technical prompts.
    const techKeywords = [
        // Programming languages
        "JavaScript", "js", "TypeScript", "ts", "Python", "py", "Java", "C++", "cpp", "C#", "csharp", "Ruby", "rb", "PHP", "Go", "Rust", "rs", "Swift", "Kotlin",
        // Frameworks and libraries
        "React", "ReactJS", "Angular", "Vue", "Next.js", "Express", "Django", "Flask", "Spring", "Laravel", "Tailwind", "Bootstrap", "jQuery", "Redux", "Zustand",
        // Databases
        "MongoDB", "PostgreSQL", "MySQL", "SQLite", "Redis", "Firebase",
        // Software development concepts
        "frontend", "backend", "full stack", "API", "REST", "GraphQL", "CRUD", "ORM", "MVC", "microservices", "CI/CD", "DevOps", "Docker", "Kubernetes", "serverless",
        // Software qualities
        "scalable", "maintainable", "error handling", "performance", "optimization", "modular", "testable",
        // Security
        "authentication", "auth", "authorization", "OAuth", "JWT", "encryption", "CORS", "XSS", "CSRF",
        // Version control
        "Git", "GitHub", "pull request", "PR", "branch", "repository",
        // Algorithms and data structures
        "algorithm", "data structure", "array", "stack", "queue", "linked list", "binary tree", "graph", "hashmap", "sorting", "searching",
        // Testing
        "unit testing", "integration testing", "e2e testing", "Jest", "Cypress", "TDD",
        // Other tech terms
        "Webpack", "Babel", "Vite", "ESLint", "WebSocket", "async/await", "promise", "middleware", "SSR", "CSR", "SEO"
    ];

    const isTechPrompt = techKeywords.some((keyword) =>
        prompt.toLowerCase().includes(keyword.toLowerCase())
    );

    return isTechPrompt ? techInstruction : generalInstruction;
};


export const generateGrokResult = async (prompt) => {
    try {

        if (!prompt || typeof prompt !== "string") {
            throw new Error("Invalid prompt. A non-empty string is required.");
        }

        const systemInstruction = getSystemInstruction(prompt);

        // The main API call using the OpenAI client compatible structure.
        const completion = await client.chat.completions.create({
            model: "grok-4", // Or any other available Grok model
            messages: [
                {
                    role: "system",
                    content: systemInstruction,
                },
                {
                    role: "user",
                    content: prompt,
                },
            ],
        });

        // Safely access the response content.
        const content = completion.choices[0]?.message?.content;
        return content || "No content generated.";

    } catch (error) {
        console.error("Error in generateGrokResult:", {
            message: error.message,
            status: error.status, // The openai library includes a status property on errors
            stack: error.stack,
        });

        // Handle specific HTTP status codes for clearer user feedback.
        if (error.status === 500 || error.status === 503) {
            throw new Error("The Grok service is temporarily unavailable. Please try again later.");
        } else if (error.status === 400 || error.status === 422) {
            throw new Error("Invalid request. Please check your prompt and try again.");
        } else if (error.status === 401) {
            throw new Error("Authentication failed. Please check your GROK_API_KEY.");
        } else {
            throw new Error("An unexpected error occurred with the Grok service. Please try again.");
        }
    }
};