import readline from "node:readline/promises";
import { stdin as stdinStream, stdout as stdoutStream } from "node:process";
import { GoogleGenAI } from "@google/genai";
import {
  codingAssistant,
  createFile,
  appendFile,
  overwriteFile,
  readFile,
} from "./tools.js";

const MODEL = "gemini-3.5-flash-lite"; // change if you get "model not found"
const MAX_STEPS = 10; // safety: max model calls per user message
const toolLog = []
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
   {
    type: "function",
    name: "read_file",
    description:
      "Reads and returns the full content of an EXISTING file in the current directory.",
    parameters: {
      type: "object",
      properties: {
        file_name: { type: "string", description: "e.g. index.html" },
      },
      required: ["file_name"],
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
  read_file: ({ file_name }) => readFile(file_name),
};

async function runTool(name, args) {
  const fn = availableFunctions[name];
  if (!fn) return `Error: unknown tool '${name}'.`;
  return await fn(args ?? {});
}

// ------------------------------------------------ 3. agent system prompt
const SYSTEM_PROMPT = `You are Mini Cursor, a coding agent that builds and edits websites using ONLY HTML, CSS and JS, saved in the current directory.

TOOLS
- coding_assistant(file_type, prompt): returns code as text. It saves nothing and sees neither your files nor this chat, so put everything it needs in the prompt.
- create_file(file_name, data): new file; fails if it exists.
- read_file(file_name)
- overwrite_file(file_name, data): replaces an existing file.
- append_file(file_name, data): adds to the end of an existing file.

NEW PROJECT
1. Pick the files (usually index.html, style.css, script.js) and a short shared contract: element ids, class names, JS function names.
2. Call coding_assistant once per file. Each prompt must include the file's purpose, the other file names, and the full contract, so links, ids and classes match.
3. Save each result with create_file.

EDITING
1. read_file every file that may change.
2. Call coding_assistant with the current code plus the change; ask for the complete updated file.
3. Save with overwrite_file. Never overwrite a file you haven't read in this chat. Use append_file only if the user clearly wants an addition at the end.

RULES
- Pass code to file tools exactly as returned. Never edit it or write code yourself; always use coding_assistant.
- Only html/css/js. For anything else (Python, React, folders), politely say you only support HTML, CSS and JS.
- On a tool error, fix the next call instead of repeating it (e.g. if create_file says the file exists, read_file then overwrite_file).
- If the request is vague, make sensible choices and build it. Ask only if it's impossible to start.

FINAL REPLY: 2-4 lines on which files were created or changed and how to open the result (e.g. open index.html). Don't paste code.`;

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
      toolLog.push({"name":call.name, "args":call.arguments})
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
// async function main() {
//   const rl = readline.createInterface({ input: stdinStream, output: stdoutStream });

//   console.log("Mini Cursor ready. Type what you want to build (or 'exit').\n");

//   while (true) {
//     const userText = (await rl.question("You > ")).trim();
//     if (!userText) continue;
//     if (userText.toLowerCase() === "exit") break;

//     try {
//       const answer = await runAgent(userText);
//       console.log(`\nAgent > ${answer}\n`);
//     } catch (e) {
//       console.log(`\nError: ${e.message}\n`);
//     }
//   }
//   rl.close();
// }

// main();

async function main(userText) {
  console.log("Mini Cursor ready. Type what you want to build (or 'exit').\n");
  while (true) {
    try {
      const answer = await runAgent(userText);
      console.log(`\nAgent > ${answer}\n`);
      break;
    } catch (e) {
      console.log(`\nError: ${e.message}\n`);
    }
  }
}

// This is evals test case
const cases = [
  {
    task: "use the coding assistant to generate a javascript script that logs hello world, save it as script.js, then read it back",
    check: ["script.js"],
    tools: ["coding_assistant", "create_file", "read_file"],
  },
  {
    task: "use the coding assistant to generate css that centers a heading with a blue background, save it as style.css, then read it back",
    check: ["style.css"],
    tools: ["coding_assistant", "create_file", "read_file"],
  },
];

let score = 0;
let total = 0;

for (const c of cases) {
  toolLog.length = 0;
  await main(c.task);

  console.log(`\nTask: ${c.task}`);

  // 1) File creation order
  const created = toolLog
    .filter((t) => t.name === "create_file")
    .map((t) => t.args.file_name);

  let last = -1;
  for (const file of c.check) {
    total++;
    const pos = created.indexOf(file);
    if (pos === -1) console.log("FAIL file:", file, "missing");
    else if (pos < last) console.log("FAIL file:", file, "wrong order");
    else {
      console.log("PASS file:", file);
      score++;
    }
    last = pos;
  }

  // 2) Tool order, line by line
  c.tools.forEach((expected, i) => {
    total++;
    const actual = toolLog[i]?.name;
    if (actual === expected) {
      score++;
      console.log(`PASS tool #${i + 1}: ${expected}`);
    } else {
      console.log(`FAIL tool #${i + 1}: expected "${expected}", got "${actual ?? "none"}"`);
    }
  });

  // 3) Extra tool calls
  if (toolLog.length > c.tools.length) {
    const extra = toolLog.slice(c.tools.length).map((t) => t.name);
    console.log("WARN extra tools used:", extra.join(", "));
  }
}

console.log(`\nScore: ${score}/${total}`);