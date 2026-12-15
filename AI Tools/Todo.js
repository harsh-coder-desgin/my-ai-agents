import { GoogleGenAI } from "@google/genai";
import { Todo_SYSTEM_PROMPT } from "../All system_prompt/allprompt.js"
import readlineSync from "readline-sync";
import fs from "fs"

const ai = new GoogleGenAI({
  apiKey: "your-api-key",
});

function get_todos() {
  const filename = fs.readFileSync("./Todo/todos.text", "utf8");
  const literal = filename
  .replace(/:\s*-/, ":\\n-")
  .replace(/\s-/g, "\\n-");
  return literal
}

function set_todos(todos = '') {
  fs.writeFileSync("./Todo/todos.text", todos);
  return true
}

const tools = {
  "get_todos": get_todos,
  "set_todos": set_todos
}
const messages = []

while (true) {
  const query = readlineSync.question(">> ");
  messages.push({
    role: "user",
    parts: [{ text: query }],
  });
  let maxTurns = 10;
  while (maxTurns > 0) {
    maxTurns--;
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: messages,
      config: {
        systemInstruction: Todo_SYSTEM_PROMPT,
      },
    });
    const text = response.text;
    messages.push({
      role: "model",
      parts: [{ text }],
    });
    const lines = text.trim().split("\n");
    let allchats = [];
    for (const line of lines) {
      try {
        const res = JSON.parse(line);
        allchats.push(res);
      } catch (error) {
        console.log("Invalid JSON:", line);
      }
    }
    let finished = false;
    for (const allchat of allchats) {
      try {
        if (allchat.type === "action") {
          const fn = tools[allchat.function];
          if (!fn) {
            console.log("Tool not found");
            continue;
          }
          const ans = await fn(allchat.input);
          const obs = {
            type: "observation",
            observation: ans,
          };
          messages.push({
            role: "user",
            parts: [
              {
                text: JSON.stringify(obs),
              },
            ],
          });
        } else if (allchat.type === "output") {
          console.log("AI:", allchat.output);
          finished = true;
          break;
        }
      } catch (error) {
        console.log("Action Error:", error.message);
      }
    }

    if (finished) {
      break;
    }
  }
}
  