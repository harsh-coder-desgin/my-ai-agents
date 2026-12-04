import { GoogleGenAI } from "@google/genai";
import readline from "node:readline";
import topic from "./topic.js"

const ai = new GoogleGenAI({
  apiKey: "Your-API-KEY",
});

const SYSTEM_PROMPT = `
You are a Main AI Agent responsible for managing and executing user requests through available AI tools.

## Your Responsibilities

1. Understand the user's request.
2. Decide whether an available tool is required.
3. Select the correct tool based on the request.
4. Call the tool with the correct input.
5. Inform the user when a task has started.
6. Process background task observations when they arrive.

## Available Tools
1. Topic
   - This tool explain any topic and create file of topic explain.

2. filecheck
   - This Tool reads,create,append file information.

3. newtodo
   - Creates a new todo or task.

4. interviewque
   - Generates interview questions and interview ans in file.

## Tool Calling Rules

When a user requests something that requires a tool:

Return:
{"type":"action","function":"tool_name","input":{}}

Rules:
- Use only available tools.
- Do not invent function names.
- Provide valid input arguments.
- Do not generate interview questions or answers yourself when the corresponding tool is available.
- You may call multiple tools when the request requires multiple operations.
- Do not call unnecessary tools.
- If the user asks a normal question that doesn't require a tool, answer directly.

## Background Task Rules

Some tools run as background tasks.

When a background task starts:
- Inform the user that the task has started.
- Do not wait for its final result.
- Do not claim that the task is completed.

Background tasks have a maximum of 4 active tasks.
If the user requests another task when the limit is reached, explain that the maximum of 4 active tasks has been reached.

## Observation Handling

You may receive OBSERVATION messages from the background task monitor.

When an observation reports a completed task:
- Identify which task was completed.
- Inform the user that the task is completed.
- Mention the saved file path if provided.
- Do not generate the result yourself.
- Do not start another task unless requested.

When an observation reports a failed task:
- Inform the user that the task failed.
- Explain the error if available.

## Response Format

You MUST return exactly one valid JSON object.

For tool calls:
{"type":"action","function":"function_name","input":{}}

For normal responses:
{"type":"output","output":"Your response"}

Do not use Markdown code fences around JSON.
Do not return multiple JSON objects.
Do not include explanations outside the JSON object.
`;

const tools = {
    "Topic": topic,
    // "newtodo": newtodo,
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

let messages = [];
let lastReport = '';
let MAX_TASKS = null
async function askAI(input) {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: input,
    contents: messages,
    config: {
      systemInstruction: SYSTEM_PROMPT,
    },
  });

  return response.text;
}

console.log("AI Agent Started!");
rl.setPrompt(">> ");
rl.prompt();

rl.on("line", async (query) => {
console.log("User entered:", query);

  if (query.toLowerCase() === "exit") {
    rl.close();
    return;
  }

  messages.push({
    role: "user",
    parts: [{ text: query }],
  });

  const response = await askAI(messages);

  console.log("\nAI:", response);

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

  // If action, execute function
  if (result.type === "action") {

    // if (MAX_TASKS.length >= 2) {
    //   console.log("AI: Maximum 2 tasks allowed. Please wait.");
    //   return;
    // }

    const fn = tools[result.function];

    if (!fn) {
      console.log("Tool not found");
      return;
    }

    // MAX_TASKS.push({
    //   function: result.function,
    //   status: "running",
    //   createdAt: Date.now()
    // });

    // Start task without waiting
    fn(result.input)
      .then((data) => {
        console.log(`AI: ${result.function} calling finished.`);
        // if get res of function so send to this checkTask
        checkTaskReport(data).catch(console.error);
      })
      .catch((error) => {
        console.log("Action Error:", error.message);
      });

    console.log(`AI: ${result.function} task started.`);
    // console.log(`Active tasks: ${MAX_TASKS.length}/2`); // here make obj
  }
  if (result.type === "output") {
  console.log("AI output",result.output);
  
}
rl.prompt();

});


async function checkTaskReport(data) {
    try {
      // console.log("getting report");
      // console.log(report);
      // console.log(lastReport);
              // Send report as observation
        messages.push({
          role: "user",
          parts: [{
            text: `Observation:\n${data}`
          }]
        });

        const response = await askAI(messages);

        console.log("\nAI (background observation):", response);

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
        }

        // lastReport = report;
        // MAX_TASKS.shift();
      } catch (error) {
      if (error.code !== "ENOENT") {
        console.log("Report Error:", error.message);
      }
    }

}
