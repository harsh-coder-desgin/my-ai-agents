import { GoogleGenAI } from "@google/genai";
import { Topic_Explain_System_Prompt } from "../All system_prompt/allprompt.js"
import fs from "fs"

async function topic(taksUser) {
    const ai = new GoogleGenAI({
        apiKey: "Your-API-KEY",
    });

    async function search_in_google(task) {
        const ai = new GoogleGenAI({
            apiKey: "Your-API-KEY",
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
            let hasError = false;
            for (const line of lines) {
                try {
                    const res = JSON.parse(line);
                    allchats.push(res);
                } catch (error) {
                    console.log("Invalid JSON For tool:", line);
                    hasError = true;
                    break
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
                        const fileNames = `${folderPath}/${taksUser.topic || "Topic"}.text`;
                        fs.writeFileSync(fileNames, "", "utf-8");
                        fs.appendFileSync(fileNames, allchat.output + "\n", "utf-8");
                        finished = true;
                        break;
                    }
                } catch (error) {
                    hasError = true;
                    console.log("Action Error:", error.message);
                }
            }
            if (finished) {
                return `${taksUser} this topic file was successfully created in user desktop in Topic Folder`
                break;
            }
            if (hasError) {
                return `Failed to create ${taksUser} topic file`
                break;
            }
        } catch (error) {
            hasError = true;
            console.log("Action Error:", error.message);
            break;
        }
    }
}

export default topic