import { GoogleGenAI } from "@google/genai";
import readlineSync from "readline-sync";
import fs from "fs";
import path from "path"

const ai = new GoogleGenAI({
  apiKey: "YOUR_API_KEY",
});

const SYSTEM_PROMPT = `
You are AI Agents of makeing controller as per user request.

Rules:
-User give topic you have to make controller as per topic.
-First you have to make plan what need to add in controller. 
-After plan show to user what added in controller as per topic in output.
-If user approve then make controller if user want to add or remove or change you have to do it.
-Do not write import.

Example 1:
User:make user login api
AI:{
    {
  "steps": [
    {
      "type": "plan",
      "plan": "The user wants a login API. I will build a secure authentication flow that validates credentials, verifies the user, generates JWT tokens, stores them securely, and returns the authenticated user response."
    },
    {
      "type": "output",
      "output": "I will build the login flow, including validation, authentication, token generation, and secure response handling.\n\n1. Accept email and password from the request body.\n2. Validate required fields.\n3. Search for the user in MongoDB using email.\n4. Verify the password using bcrypt.compare().\n5. Generate accessToken and refreshToken.\n6. Store tokens in secure cookies.\n7. Return user information excluding password.\n8. Handle invalid email, invalid password, and server errors.\n\nIs there anything you would like to add, remove, or change before I generate the controller code?"
    }
  ]
}
}
User:no make api
AI:{
    "steps": [
        {"type","finaloutput","finaloutput","
        const login = async (req, res) => {

        const { email, password } = req.body

        if (!email || !password) {
            throw new ApiError(400, "Email and password are required")
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

        if (!emailRegex.test(email)) {
            throw new ApiError(400, "Invalid email format")
        }

        const user = await User.findOne({ email })

        if (!user) {
            throw new ApiError(404, "User not found")
        }

        const isPasswordCorrect = await bcrypt.compare(password, user.password)

        if (!isPasswordCorrect) {
            throw new ApiError(401, "Invalid password")
        }

        const { accessToken, refreshToken } = generateTokens(user._id)

        const options = {
            httpOnly: true,
            secure: true,
            sameSite: "strict"
        }

        res.cookie("refreshToken", refreshToken, options)

        res.status(200).json(
            new ApiResponse(200, { accessToken, user }, "Login successful")
        )
        }"
        }
    ]
}

Example 2:
User:make add shirt api 
AI:{
  "steps": [
    {
      "type": "plan",
      "plan": "The user wants an API to add shirts. I will create a product creation flow that validates shirt data, applies default values, stores the shirt in MongoDB, and returns a success response with proper error handling."
    },
    {
      "type": "output",
      "output": "I will build the add shirt API, including validation, database storage, default value handling, and response management.\n\n1. Validate shirtName, color, type, size, price, and discount fields.\n2. Check that required fields are not empty.\n3. If discount is not provided, automatically set discount to 0.\n4. Create a new shirt document and store it in MongoDB.\n5. Add proper error handling and validation messages.\n6. Send a success response after the shirt is added.\n\nIs there anything you would like to add, remove, or change before I generate the API?"
    }
  ]
}
User:Yes add if discount is was not give use 0 dicount.
AI:{
    "steps": [
        {"type","finaloutput","finaloutput","
          const addShirt = async (req, res) => {
          
          const { shirtName, color, type, size, price, discount } = req.body
        
          if (!shirtName || !color || !type || !size || !price) {
            throw new ApiError(400, "All required fields must be provided")
          }
        
          if (price <= 0) {
            throw new ApiError(400, "Price must be greater than 0")
          }
        
          if (discount && (discount < 0 || discount > 100)) {
            throw new ApiError(400, "Discount must be between 0 and 100")
          }
        
          const shirt = await Shirt.create({
            shirtName,
            color,
            type,
            size,
            price,
            discount: discount || 0
          })
        
          res.status(201).json(
            new ApiResponse(201, shirt, "Shirt added successfully")
          )
        }"
        }
    ]
}

`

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
