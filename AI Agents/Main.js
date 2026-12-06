import { GoogleGenAI } from "@google/genai";
import readline from "node:readline";
import topic from "./topic.js"
import interviewque from "./interview_que.js"
import { Main_Agent_System_Prompt } from "../All system_prompt/allprompt.js"

const ai = new GoogleGenAI({
  apiKey: "Your-API-KEY",
});

const tools = {
  "Topic": topic,
  "interviewque": interviewque,
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

let messages = [];
let MAX_TASKS = []
async function askAI(input) {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: input,
    contents: messages,
    config: {
      systemInstruction: Main_Agent_System_Prompt,
    },
  });

  return response.text;
}

console.log("AI Agent Started!");
rl.setPrompt(">> ");
rl.prompt();

rl.on("line", async (query) => {

  if (query.toLowerCase() === "exit") {
    rl.close();
    return;
  }

  messages.push({
    role: "user",
    parts: [{ text: query }],
  });

  const response = await askAI(messages);

  let result;

  try {
    result = JSON.parse(response.trim());
  } catch {
    console.log("Invalid AI response");
    return;
  }

  messages.push({
    role: "model",
    parts: [{ text: response }],
  });

  if (result.type === "action") {

    if (MAX_TASKS.length >= 2) {
      console.log("AI: Maximum 2 tasks allowed. Please wait.");
      return;
    }

    const fn = tools[result.function];

    if (!fn) {
      console.log("Tool not found");
      return;
    }

    MAX_TASKS.push({
      function: result.function,
      status: "running",
      createdAt: Date.now()
    });

    fn(result.input)
      .then((data) => {
        checkTaskReport(data).catch(console.error);
      })
      .catch((error) => {
        console.log("Action Error:", error.message);
      });

    console.log(`AI: ${result.function} task started.`);
    console.log(`Active tasks: ${MAX_TASKS.length}/2`);
  }
  if (result.type === "output") {
    console.log("AI output", result.output);
  }
  rl.prompt();

});


async function checkTaskReport(data) {
  try {
    messages.push({
      role: "user",
      parts: [{
        text: `Observation:\n${data}`
      }]
    });
    const response = await askAI(messages);
    messages.push({
      role: "model",
      parts: [{ text: response }]
    });

    let result;

    try {
      result = JSON.parse(response.trim());
    } catch {
      result = null;
    }

    if (result?.type === "output") {
      console.log("AI:", result.output);
      rl.prompt();
    }

    MAX_TASKS.shift();
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.log("Report Error:", error.message);
    }
  }

}
