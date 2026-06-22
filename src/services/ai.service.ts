import type { RubricCriterion } from "@/types";

export interface AIAnalysisResult {
  predictedMark: number;
  maxMark: number;
  confidence: number;
  criteriaScores: { id: string; name: string; predicted: number; max: number; feedback: string }[];
  strengths: string[];
  improvements: string[];
  summary: string;
  lecturerFeedback: string;
}

export async function analyzeAssignment(
  assignmentTitle: string,
  assignmentDescription: string,
  rubric: RubricCriterion[],
  submissionText: string
): Promise<AIAnalysisResult> {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
  if (!apiKey) throw new Error("OpenAI API key not configured. Add VITE_OPENAI_API_KEY to your .env file.");

  const maxMark = rubric.reduce((sum, r) => sum + r.maxMark, 0) || 100;

  const systemPrompt = `You are an expert academic assessor. Analyze the student submission and predict marks based on the rubric. Return ONLY valid JSON matching this exact schema:
{
  "predictedMark": number,
  "maxMark": number,
  "confidence": number (0-100),
  "criteriaScores": [{ "id": string, "name": string, "predicted": number, "max": number, "feedback": string }],
  "strengths": string[],
  "improvements": string[],
  "summary": string,
  "lecturerFeedback": string
}`;

  const userPrompt = `Assignment: ${assignmentTitle}
Description: ${assignmentDescription}
Max Mark: ${maxMark}

Rubric:
${rubric.map(r => `- ${r.name} (${r.maxMark} marks): ${r.description}`).join("\n")}

Student Submission:
${submissionText.slice(0, 6000)}`;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      max_tokens: 1500,
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  const content = data.choices[0]?.message?.content;
  const parsed = JSON.parse(content) as AIAnalysisResult;
  parsed.maxMark = maxMark;
  return parsed;
}

export interface NoteSummary {
  headline: string;
  bullets: string[];
  keyTerms: string[];
}

export async function summarizeNote(content: string, courseCode?: string): Promise<NoteSummary> {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
  if (!apiKey) throw new Error("OpenAI API key not configured. Add VITE_OPENAI_API_KEY to your .env file.");

  const systemPrompt = `You are a study assistant summarizing university notes. Return ONLY valid JSON:
{"headline": "one sentence summary", "bullets": ["key point 1", "key point 2", "key point 3"], "keyTerms": ["term1", "term2", "term3"]}
Bullets: 3-5 concise key concepts. keyTerms: 3-6 important vocabulary words or phrases.`;

  const userPrompt = `Summarize these ${courseCode || "university"} notes:\n\n${content.slice(0, 4000)}`;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      max_tokens: 600,
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  return JSON.parse(data.choices[0]?.message?.content || "{}") as NoteSummary;
}

export interface GeneratedFlashcard {
  front: string;
  back: string;
}

export async function generateFlashcards(
  text: string,
  courseCode: string,
  count: number
): Promise<GeneratedFlashcard[]> {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY;
  if (!apiKey) throw new Error("OpenAI API key not configured. Add VITE_OPENAI_API_KEY to your .env file.");

  const systemPrompt = `You are a study assistant creating university flashcards. Return ONLY valid JSON:
{"cards": [{"front": "concise question", "back": "clear 1-3 sentence answer"}]}
Rules: questions test understanding, not just recall. Avoid trivial questions. Cover key concepts.`;

  const userPrompt = `Create exactly ${count} flashcard Q&A pairs for a ${courseCode || "university"} student from this content:\n\n${text.slice(0, 5000)}`;

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      max_tokens: 2000,
      temperature: 0.5,
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.error?.message || `OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  const parsed = JSON.parse(data.choices[0]?.message?.content || "{}");
  const cards = parsed.cards as GeneratedFlashcard[];
  if (!Array.isArray(cards) || cards.length === 0) throw new Error("AI returned no flashcards");
  return cards;
}

export async function extractTextFromFile(file: File): Promise<string> {
  if (file.type === "text/plain" || file.name.endsWith(".txt") || file.name.endsWith(".md")) {
    return file.text();
  }
  if (file.type === "application/pdf") {
    return `[PDF: ${file.name}] — Please describe your assignment content below for AI analysis.`;
  }
  if (file.name.endsWith(".js") || file.name.endsWith(".ts") || file.name.endsWith(".py") ||
      file.name.endsWith(".java") || file.name.endsWith(".cpp") || file.name.endsWith(".c")) {
    return file.text();
  }
  return `[File: ${file.name}] — Please describe your assignment content below for AI analysis.`;
}
