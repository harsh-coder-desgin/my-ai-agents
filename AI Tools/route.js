import { GoogleGenAI } from "@google/genai";
import readlineSync from "readline-sync";
import { Route_System_Prompt } from "../All system_prompt/allprompt.js"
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

// const folderPath = process.argv[2]

console.log()
console.log(c.gray + '─'.repeat(40))
console.log(c.magenta + c.bold + '      ✦  AI Route Generator  ✦' + c.reset)
console.log(c.gray + '─'.repeat(40) + c.reset)
console.log()

const files_name = ['shirt.route.js', 'delivery.route.js', 'review.route.js']
const messages = []
let finalfiledata = []
let filesnew = 0

while (true) {
    if (finalfiledata.length > 0) {
        // const filePath = path.join(folderPath, files_name[filesnew])
        // fs.writeFileSync(filePath, finalfiledata[0]);
        fs.writeFileSync("chat.rroute.js", finalfiledata[0]);
        finalfiledata.pop()
        console.log(`  ${c.green}✔${c.reset}  ${c.gray}[SAVE]   ${c.reset}${c.white}Route file created${c.reset}`)
        console.log(`  ${c.cyan}→${c.reset}  ${c.gray}[FILE]   ${c.reset}${c.cyan}${files_name[filesnew]}${c.reset}`)
        console.log(`  ${c.green}✔${c.reset}  ${c.gray}[DONE]   ${c.reset}${c.green}Ready for next input${c.reset}`)
        console.log()
        filesnew += 1
    }
    const query = readlineSync.question(">> ");
    messages.push({
        role: "user",
        parts: [{ text: query }],
    });
    let maxTurns = 10;
    while (maxTurns > 0) {
        maxTurns--;
        console.log(`  ${c.magenta}⠙${c.reset}  ${c.gray}[AI]     ${c.reset}${c.magenta}Thinking...${c.reset}`)
        try {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash-lite",
                contents: messages,
                config: {
                    systemInstruction: Route_System_Prompt,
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
                        console.log(`  ${c.yellow}◈${c.reset}  ${c.gray}[BUILD]  ${c.reset}${c.yellow}Generating schema...${c.reset}`)
                        finalfiledata.push(allchat.finaloutput || "Error shomething worng")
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
        } catch (error) {
            console.log(`  ${c.red}✖${c.reset}  ${c.gray}[ERROR]  ${c.reset}${c.red}${error.message}${c.reset}`)
        }
    }
}
