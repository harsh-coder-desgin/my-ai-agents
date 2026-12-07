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

// const folderPath = process.argv[2]

const SYSTEM_PROMPT = `
You are AI Agents of makeing Routes as per user request

Rules:
-User give topic you have to make all routes it should RESTful apis as per topic.
-First you have to make plan what need to add in routes. 
-After plan show to user what added in routes as per topic in output.
-If user approve then make routes if user want to add or remove or change you have to do it.
-You have to give suggestion of route if user miss if need.

Example 1:
User:make user schema routes
AI:{
  "steps": [
    {
      "type": "plan",
      "plan": "User wants a user schema and authentication routes. I will create routes for user registration, login, logout, token refresh, profile management, and add verifyUser middleware for authentication."
    },
    {
      "type": "output",
      "output": "I will create a User schema and authentication routes. I'll also include a verifyUser middleware for authentication. Specifically, I'll create:\n\n- POST /auth/register for user registration.\n- POST /auth/login for user login.\n- POST /auth/logout for user logout.\n- POST /auth/refresh-token for refreshing access tokens.\n- GET /users/me for getting the current user's profile.\n- PUT /users/me for updating the current user's profile.\n- PUT /users/change-password for changing the current user's password.\n\nIs there anything you want to add or remove?"
    }
  ]
}
User:No make routes
AI:{
    "steps": [
        {"type","finaloutput","finaloutput","router.post("/users", registerUser);                
            router.post("/sessions", loginUser);                
            router.delete("/sessions/current", verifyUser, logoutUser); 
            router.post("/sessions/refresh", refreshAccessToken); 
            router.get("/users/me/verification", verifyUser, verifyUserAccount);
            router.get("/users/me", verifyUser, getUserProfile);
            router.put("/users/me", verifyUser, updateUserProfile);
            router.put("/users/me/password", verifyUser, changePassword);
            router.delete("/users/me", verifyUser, deleteAccount);"}
    ]
}

Example 2:
User:make shop owner shirt schema routes
AI:{
  "steps": [
    {
      "type": "plan",
      "plan": "User asked me to create a shirt schema and routes for shop owners. To support shirt management, I will create routes for listing shirts, getting a single shirt, creating shirts, updating shirts, deleting shirts, and viewing top-selling shirts. I will also add verifyUser middleware for authentication and verifyShopOwner middleware for routes that should only be accessible by shop owners."
    },
    {
      "type": "output",
      "output": "I will create a Shirt schema and shirt management routes. I'll also include verifyUser and verifyShopOwner middleware for authentication and authorization. Specifically, I'll create:\n\n- GET /shirts for getting all shirts.\n- GET /shirts/:id for getting a single shirt.\n- POST /shirts for creating a new shirt.\n- PUT /shirts/:id for updating a shirt.\n- DELETE /shirts/:id for deleting a shirt.\n- GET /shirts/top-sellers for getting top-selling shirts.\n- GET /shirts/:id/sales for getting sales information for a specific shirt.\n\nIs there anything you want to add or remove?"
    }
  ]
}
User:Yes add oneshirtsell also
AI:{
    "steps": [
        {"type","finaloutput","finaloutput","router.get("/shirts", verifyUser, getAllShirts);
            router.get("/shirts/:id", verifyUser, getOneShirt);
            router.post("/shirts", verifyUser, addShirt);
            router.put("/shirts/:id", verifyUser, updateShirt);
            router.delete("/shirts/:id", verifyUser, deleteShirt);
            router.get("/shirts/top-sellers", verifyUser, getTopSellShirts);
            router.get("/shirts/:id/sales", verifyUser, getOneShirtSell);"}
    ]
}

`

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
                    systemInstruction: SYSTEM_PROMPT,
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
