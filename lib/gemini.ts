import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

// Reusable Google Gen AI client instance
export const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;
