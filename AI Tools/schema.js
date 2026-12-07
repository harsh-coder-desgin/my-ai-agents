import { GoogleGenAI } from "@google/genai";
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

const SYSTEM_PROMPT = `
You are AI Agents of makeing Mongodb Scehma as per user request

Rules:
-If user want some converstion you give output.
-user give topic you have to make schema.
-First you have to make plan what need to add in schema 
-After plan show to user what added in schema as per topic in output.
-If user want to add or remove or change you have to do it.
-If user approve then make schema in finaloutput. 

Example 1:
User:make user schema
AI:{
  "steps": [
    {"type":"plan","plan":"user ask me to make user schema i will make email,password,username i will ask user for approve"}
    {"type":"output","output":"This email,password,username is any thing i have to add or remove?"}
  ]
}
User:No make schema
AI:"steps": [
    {"type":"finaloutput","finaloutput":"import mongoose from "mongoose";
    const userSchema = new mongoose.Schema(
      {
        username: {
          type: String,
          required: true,
          trim: true,
        },
    
        email: {
          type: String,
          required: true,
          unique: true,
          lowercase: true,
          trim: true,
        },
    
        password: {
          type: String,
          required: true,
          minlength: 6,
        },
    
      },
      { timestamps: true }
    );
    
    const User = mongoose.model("User", userSchema);
    export default User"}
 ]

Example 2:
User:Hi
AI:{
  "steps": [
    {"type":"plan","plan":"User simple say hi i will craete simple geet and talk "}
    {"type":"output","output":"Hi how are you what schema did you what to make"}
  ]
}
User:make Delivey boy schema
AI:{
  "steps": [
    {"type":"plan","plan":"user ask me to make Delivey boy schema i will make phone number,password,state i will ask user for approve"}
    {"type":"output","output":"This phone number,password,state is any thing i have to add or remove?"}
  ]
}
User:Yes add name also
AI:"steps": [
    {"type":"finaloutput","finaloutput":"
    import mongoose from "mongoose";
    
    const deliveryBoySchema = new mongoose.Schema(
      {
        name: {
          type: String,
          required: true,
          trim: true,
        },
    
        phone: {
          type: String,
          required: true,
          unique: true,
        },
    
        password: {
          type: String,
          required: true,
          minlength: 6,
        },
    
      },
      { timestamps: true }
    );
    
    const DeliveryBoy = mongoose.model("DeliveryBoy", deliveryBoySchema);
    export default DeliveryBoy;"}
]

`
const files_name = ['Reviews.model.js']
const messages = []
let finalfiledata = []
let filesnew = 0

console.log()
console.log(c.gray + '─'.repeat(40))
console.log(c.magenta + c.bold + '      ✦  AI Schema Generator  ✦' + c.reset)
console.log(c.gray + '─'.repeat(40) + c.reset)
console.log()

while (true) {
  if (finalfiledata.length > 0) {
    const filePath = path.join(folderPath, files_name[filesnew])
    fs.writeFileSync(filePath, finalfiledata[0]);
    filesnew += 1
    finalfiledata.pop()
    console.log(`  ${c.green}✔${c.reset}  ${c.gray}[SAVE]   ${c.reset}${c.white}Schema file created${c.reset}`)
    console.log(`  ${c.cyan}→${c.reset}  ${c.gray}[FILE]   ${c.reset}${c.cyan}${files_name[filesnew]}${c.reset}`)
    console.log(`  ${c.green}✔${c.reset}  ${c.gray}[DONE]   ${c.reset}${c.green}Ready for next input${c.reset}`)
    console.log()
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
        model: "gemini-2.5-flash",
        contents: messages,
        config: {
          systemInstruction: SYSTEM_PROMPT,
        },
      });
      const text = response.text;
      messages.push({
        role: "model",
        parts: [{ text }],
      });
      let allchats = [];
      try {
        const res = JSON.parse(text.replace(/```json/g, "").replace(/```/g, "").trim());
        allchats.push(res);
        console.log(`  ${c.magenta}⠙${c.reset}  ${c.gray}[AI]     ${c.reset}${c.green}Completed${c.reset}`)
      } catch (error) {
        console.log(`  ${c.red}✖${c.reset}  ${c.gray}[ERROR]  ${c.reset}${c.red}Failed to parse AI response${c.reset}`)
        console.log("Error while Get Fetch Ai Response");
      }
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
          console.log(`  ${c.red}✖${c.reset}  ${c.gray}[ERROR]  ${c.reset}${c.red}'error.message'${c.reset}`)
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
