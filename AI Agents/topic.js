import { GoogleGenAI } from "@google/genai";
import { Topic_Explain_System_Prompt } from "../All system_prompt/allprompt.js"
import fs from "fs"

async function topic(taksUser) {
    const ai = new GoogleGenAI({
        apiKey: "YOUR_API_KEY",
    });

    async function search_in_google(task) {
        const ai = new GoogleGenAI({
            apiKey: "YOUR_API_KEY",
        });
        try {
            const interaction = await ai.interactions.create({
                model: "gemini-2.5-flash",
                input: task,
                tools: [{ type: "google_search" }]
            });
            return interaction.output_text
        } catch (error) {
            console.log("Action Error:", error.message);
            return error.message
        }
    }

    const tools = {
        "search_in_google": search_in_google,
    }

    const messages = []
    messages.push({ role: "user", parts: [{ text: taksUser.topic || '' }] });
    let maxTurns = 10;
    while (maxTurns > 0) {
        maxTurns--;
        try {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: messages,
                config: {
                    systemInstruction: Topic_Explain_System_Prompt,
                },
            });
            const text = response.text;
            messages.push({
                role: "model",
                parts: [{ text }],
            });
            const lines = text.trim().split(/\r?\n+/);
            let allchats = [];
            for (const line of lines) {
                try {
                    console.log(line);
                    const res = JSON.parse(line);
                    allchats.push(res);
                } catch (error) {
                    console.log("Invalid JSON For tool:", line);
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
                        const folderPath = "../../TopicExplain";
                        await fs.promises.mkdir(folderPath, { recursive: true });
                        const fileNames = `${folderPath}/topic_${Date.now()}.text`;
                        fs.writeFileSync(fileNames, "", "utf-8");
                        fs.appendFileSync(fileNames, allchat.output + "\n", "utf-8");
                        console.log("File created and data appended!");
                        finished = true;
                        break;
                    }
                } catch (error) {
                    console.log("Action Error:", error.message);
                }
            }
            if (finished) {
                return "User Topic file was create taks done complete"
                break;
            }
        } catch (error) {
            console.log("Action Error:", error.message);
        }
    }
}

export default topic