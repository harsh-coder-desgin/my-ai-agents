import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";

const ALLOWED_TYPES = new Set(["html", "css", "js"]);

const SYSTEM_PROMPT = (fileType) => `You are a senior front-end engineer with 10+ years of experience.
You write clean, modern, readable, production-quality code.

Rules:
- You only work with the requested file type: ${fileType.toUpperCase()}.
- Follow best practices (semantic HTML, accessible markup, responsive CSS,
  modern ES6+ JavaScript, no unnecessary dependencies).
- Add short, useful comments only where they help.
- Return ONLY the raw code for the file. No explanations, no markdown fences.`;

// ---------------------------------------------------------------- helpers
function safePath(fileName) {
  if (!fileName || fileName !== path.basename(fileName)) {
    throw new Error("fileName must be a plain name (no folders or paths).");
  }
  if (fileName.startsWith(".")) {
    throw new Error("hidden files are not allowed.");
  }
  const ext = path.extname(fileName).slice(1).toLowerCase();
  if (!ALLOWED_TYPES.has(ext)) {
    throw new Error(`only ${[...ALLOWED_TYPES].join(", ")} files are allowed.`);
  }
  return path.join(process.cwd(), fileName);
}

function stripFences(text) {
  text = text.trim();
  const match = text.match(/^```[a-zA-Z]*\n([\s\S]*?)\n```$/);
  return match ? match[1] : text;
}

// ------------------------------------------------------------------ tools
/** Tool 1: senior-engineer style code generation. Text in, text out. */
export async function codingAssistant(fileType, prompt) {
  fileType = String(fileType).toLowerCase().trim().replace(/^\./, "");
  if (!ALLOWED_TYPES.has(fileType)) {
    return `Error: fileType must be one of ${[...ALLOWED_TYPES].join(", ")}.`;
  }

  try {
    const ai = new GoogleGenAI({
        apiKey:"YOUR_API_KEY"
    }); // reads GEMINI_API_KEY
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: SYSTEM_PROMPT(fileType),
      },
    });
    return stripFences(response.text ?? "");
  } catch (e) {
    return `Error: ${e.message}`;
  }
}

/** Tool 2: create a NEW file. Fails if it already exists. */
export function createFile(fileName, data) {
  try {
    const p = safePath(fileName);
    if (fs.existsSync(p)) {
      return `Error: '${fileName}' already exists. Use overwriteFile or appendFile.`;
    }
    fs.writeFileSync(p, data, { encoding: "utf-8", flag: "wx" });
    return `Created '${fileName}'.`;
  } catch (e) {
    return `Error: ${e.message}`;
  }
}

/** Tool 3: append to an EXISTING file. */
export function appendFile(fileName, data) {
  try {
    const p = safePath(fileName);
    if (!fs.existsSync(p)) {
      return `Error: '${fileName}' does not exist. Use createFile first.`;
    }
    fs.appendFileSync(p, data, "utf-8");
    return `Appended to '${fileName}'.`;
  } catch (e) {
    return `Error: ${e.message}`;
  }
}

/** Tool 4: replace full content of an EXISTING file. */
export function overwriteFile(fileName, data) {
  try {
    const p = safePath(fileName);
    if (!fs.existsSync(p)) {
      return `Error: '${fileName}' does not exist. Use createFile first.`;
    }
    fs.writeFileSync(p, data, "utf-8");
    return `Overwrote '${fileName}'.`;
  } catch (e) {
    return `Error: ${e.message}`;
  }
}

// ------------------------------------------------------------- quick test
// if (process.argv[1]?.endsWith("tools-gemini.mjs")) {
  const code = await codingAssistant(
    "html",
    "A simple page with a centered heading 'Hello' and a button"
  );
  console.log(createFile("index.html", code));
  console.log(appendFile("index.html", "\n<!-- end of file -->"));
  console.log(overwriteFile("index.html", "<h1>Replaced</h1>"));
// }