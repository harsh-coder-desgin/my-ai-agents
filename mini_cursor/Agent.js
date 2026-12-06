import readline from "node:readline/promises";
import { stdin as stdinStream, stdout as stdoutStream } from "node:process";
import { GoogleGenAI } from "@google/genai";
import {
  codingAssistant,
  createFile,
  appendFile,
  overwriteFile,
} from "./tool.js";

const MODEL = "gemini-3.7-flash"; // change if you get "model not found"
const MAX_STEPS = 10; // safety: max model calls per user message

const ai = new GoogleGenAI({ apiKey:"YOUR_API_KEY"}); // reads GEMINI_API_KEY

// ------------------------------------------------ 1. tool declarations
// What the model SEES. Interactions API uses a flat shape: { type: "function", name, ... }
const tools = [
  {
    type: "function",
    name: "coding_assistant",
    description:
      "Acts like a senior engineer. Generates HTML, CSS or JS code for a task. " +
      "Returns the code as text. It does NOT save anything to disk.",
    parameters: {
      type: "object",
      properties: {
        file_type: {
          type: "string",
          enum: ["html", "css", "js"],
          description: "Type of code to write.",
        },
        prompt: {
          type: "string",
          description: "Clear, detailed description of what the code should do.",
        },
      },
      required: ["file_type", "prompt"],
    },
  },
  {
    type: "function",
    name: "create_file",
    description:
      "Creates a NEW file in the current directory. Fails if the file already exists.",
    parameters: {
      type: "object",
      properties: {
        file_name: { type: "string", description: "e.g. index.html" },
        data: { type: "string", description: "Full content of the file." },
      },
      required: ["file_name", "data"],
    },
  },
  {
    type: "function",
    name: "append_file",
    description:
      "Appends text to the end of an EXISTING file in the current directory.",
    parameters: {
      type: "object",
      properties: {
        file_name: { type: "string" },
        data: { type: "string", description: "Text to add at the end." },
      },
      required: ["file_name", "data"],
    },
  },
  {
    type: "function",
    name: "overwrite_file",
    description:
      "Replaces the ENTIRE content of an EXISTING file in the current directory.",
    parameters: {
      type: "object",
      properties: {
        file_name: { type: "string" },
        data: { type: "string", description: "New full content of the file." },
      },
      required: ["file_name", "data"],
    },
  },
];

// ------------------------------------------------ 2. tool executor
// Maps the model's function name -> your real JS function.
const availableFunctions = {
  coding_assistant: ({ file_type, prompt }) => codingAssistant(file_type, prompt),
  create_file: ({ file_name, data }) => createFile(file_name, data),
  append_file: ({ file_name, data }) => appendFile(file_name, data),
  overwrite_file: ({ file_name, data }) => overwriteFile(file_name, data),
};

async function runTool(name, args) {
  const fn = availableFunctions[name];
  if (!fn) return `Error: unknown tool '${name}'.`;
  return await fn(args ?? {});
}

// ------------------------------------------------ 3. agent system prompt
const SYSTEM_PROMPT = `You are Mini Cursor, an AI coding agent that builds websites using ONLY HTML, CSS and JavaScript.

You have 4 tools: coding_assistant, create_file, append_file, overwrite_file.

How to work:
1. Plan which files are needed (e.g. index.html, style.css, script.js).
2. For EACH file, call coding_assistant to write the code. Mention in the prompt
   the other file names so they link correctly (e.g. <link href="style.css">,
   <script src="script.js">, and the same ids/classes across files).
3. Save the returned code with create_file (new file), overwrite_file (replace
   an existing file) or append_file (add to the end). Pass the code EXACTLY as
   returned by coding_assistant. Do not shorten or change it.
4. If a tool returns an error, read it and fix your next call.
5. When finished, reply with a short summary: files created and how to open them.

Rules:
- Only html, css and js. Refuse anything else politely.
- Never write code yourself in chat; always use coding_assistant.
- Files are saved in the current directory only.`;

// ------------------------------------------------ 4. agent loop
// The server remembers the conversation, so we only keep ONE id (previousId).
let previousId = null;

async function runAgent(userText) {
  let input = userText; // first call: user text. Next calls: function results.

  for (let step = 1; step <= MAX_STEPS; step++) {
    const interaction = await ai.interactions.create({
      model: MODEL,
      system_instruction: SYSTEM_PROMPT,
      input,
      tools,
      ...(previousId ? { previous_interaction_id: previousId } : {}),
    });
    previousId = interaction.id;

    // Collect every function call the model asked for.
    const calls = interaction.steps.filter((s) => s.type === "function_call");

    // No tool calls -> model is done, return its final text.
    if (calls.length === 0) {
      return interaction.output_text ?? "(no response)";
    }

    // Run every requested tool and send the results back as the next input.
    const functionResults = [];
    for (const call of calls) {
      console.log(`  🔧 ${call.name}(${preview(call.arguments)})`);
      const result = await runTool(call.name, call.arguments);
      console.log(`     ↳ ${String(result).split("\n")[0].slice(0, 80)}`);

      functionResults.push({
        type: "function_result",
        name: call.name,
        call_id: call.id,
        result: [{ type: "text", text: JSON.stringify(result) }],
      });
    }
    input = functionResults;
  }
  return "Stopped: reached the max number of steps.";
}

// short log helper so big code blobs don't flood the terminal
function preview(args = {}) {
  return Object.entries(args)
    .map(([k, v]) => `${k}: ${JSON.stringify(String(v).slice(0, 40))}`)
    .join(", ");
}

// ------------------------------------------------ 5. chat CLI
async function main() {
  const rl = readline.createInterface({ input: stdinStream, output: stdoutStream });

  console.log("Mini Cursor ready. Type what you want to build (or 'exit').\n");

  while (true) {
    const userText = (await rl.question("You > ")).trim();
    if (!userText) continue;
    if (userText.toLowerCase() === "exit") break;

    try {
      const answer = await runAgent(userText);
      console.log(`\nAgent > ${answer}\n`);
    } catch (e) {
      console.log(`\nError: ${e.message}\n`);
    }
  }
  rl.close();
}

main();