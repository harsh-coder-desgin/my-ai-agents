import { GoogleGenAI } from "@google/genai";
import { API_System_Prompt } from "../All system_prompt/allprompt.js"
import readlineSync from "readline-sync";
import fs from "fs";
import path from "path"

const ai = new GoogleGenAI({
  apiKey: "YOUR_API_KEY",
});

const c = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    gray: '\x1b[90m',
    white: '\x1b[97m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    red: '\x1b[31m',
    blue: '\x1b[34m',
    cyan: '\x1b[36m',
    magenta: '\x1b[35m',
}

const folderPath = process.argv[2]

const messages = []
let finalfiledata = []

console.log()
console.log(c.gray + '─'.repeat(40))
console.log(c.magenta + c.white + '      ✦  AI Api Generator  ✦' + c.reset)
console.log(c.gray + '─'.repeat(40) + c.reset)
console.log()

// const filePath = path.join(folderPath, 'order.controller.js')
// fs.writeFileSync(filePath, '');

while (true) {
    if (finalfiledata.length > 0) {
        const filePath = path.join(folderPath, 'order.controller.js')
        fs.appendFileSync(filePath, finalfiledata[0]);
        finalfiledata.pop()
        console.log(`  ${c.green}✔${c.reset}  ${c.gray}[SAVE]   ${c.reset}${c.white}Api created${c.reset}`)
        console.log(`  ${c.cyan}→${c.reset}  ${c.gray}[FILE]   ${c.reset}${c.cyan}shirt.controller.js${c.reset}`)
        console.log(`  ${c.green}✔${c.reset}  ${c.gray}[DONE]   ${c.reset}${c.green}Ready for next input${c.reset}`)
        console.log()
    }
    const query = readlineSync.question(">> ");
    messages.push({
        role: "user",
        parts: [{ text: query }],
    });
    let maxTurns = 10;
    try {
        while (maxTurns > 0) {
            console.log(`  ${c.magenta}⠙${c.reset}  ${c.gray}[AI]     ${c.reset}${c.magenta}Thinking...${c.reset}`)
            maxTurns--;
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash-lite",
                contents: messages,
                config: {
                    systemInstruction: API_System_Prompt,
                },
            });
            const text = response.text;
            messages.push({
                role: "model",
                parts: [{ text }],
            });
            let allchats = [];
            const res = JSON.parse(text.replace(/```json/g, "").replace(/```/g, "").trim());
            allchats.push(res);
            console.log(`  ${c.magenta}⠙${c.reset}  ${c.gray}[AI]     ${c.reset}${c.green}Completed${c.reset}`)
            let finished = false;
            for (const allchat of allchats[0].steps) {
                try {
                    if (allchat.type === "output") {
                        console.log()
                        console.log(`  ${c.cyan}AI ${c.gray}»${c.reset} ${c.white}${allchat.output}${c.reset}`)
                        console.log()
                        finished = true;
                        break;
                    } else if (allchat.type === "finaloutput") {
                        console.log(`  ${c.yellow}◈${c.reset}  ${c.gray}[BUILD]  ${c.reset}${c.yellow}Generating api...${c.reset}`)
                        finalfiledata.push(allchat.finaloutput)
                        finished = true;
                        break;
                    }
                } catch (error) {
                    console.log(`  ${c.red}✖${c.reset}  ${c.gray}[ERROR]  ${c.reset}${c.red}${error.message}${c.reset}`)
                    console.log("Action Error:", error.message);
                }
            }
            if (finished) {
                break;
            }
        }
    } catch (error) {
        console.log(`  ${c.red}✖${c.reset}  ${c.gray}[ERROR]  ${c.reset}${c.red}${error.message}${c.reset}`)
    }
}
