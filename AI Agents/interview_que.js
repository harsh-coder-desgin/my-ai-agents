import { GoogleGenAI } from "@google/genai";
import fs from "fs"

async function interviewque(userInput) {

    const ai = new GoogleGenAI({
        apiKey: "Your-api-key",
    });

    async function generateQuestions(userInput) {
        const interaction = await ai.interactions.create({
            model: "gemini-3.8-flash",
            input: `
        Act as an experienced technical interviewer conducting a real-world technical interview.
        Generate 10 ${userInput} interview questions based on actual company interview patterns. Mix easy, medium, and hard questions. Include practical scenarios, problem-solving questions, conceptual questions.
        Avoid repetitive or purely definition-based questions. Focus on evaluating real technical knowledge.
        Return questions in a numbered list.
        `,
            background: true,
        });

        return interaction.id;
    }

    async function generateAnswer(question) {
        const interaction = await ai.interactions.create({
            model: "gemini-3.8-flash",
            input: `
          Act as an experienced technical interviewer.
    
          Answer this interview question: ${question}
    
          Include:
          1. Simple explanation
          2. How it works internally
          3. Practical example
          4. Real-world use case
          5. Follow-up interview question
        `,
            background: true,
        });

        return interaction.id;
    }

    async function getTaskResult(taskId) {
        while (true) {
            const result = await ai.interactions.get(taskId);

            if (result.status === "completed") {
                return result.output_text;
            }

            if (result.status === "in_progress") {
                console.log("Task is still in progress...");
            }

            if (
                result.status === "failed" ||
                result.status === "cancelled"
            ) {
                throw new Error(`Task ${result.status}`);
            }

            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }

    // Task 1: Generate questions
    const questionTaskId = await generateQuestions(userInput);

    console.log("Generating questions...");
    
    const questions = await getTaskResult(questionTaskId);
    const fileNames = `../../interview_prepare/questions_${Date.now()}.txt`;

    fs.writeFileSync(fileNames, questions, "utf-8");

    console.log("Questions saved:", fileNames);

    console.log("Questions:", questions);

    // For now, let's use the first question
    const selectedQuestion = questions.split("\n")[0];

    // Task 2: Generate answer
    const answerTaskId = await generateAnswer(selectedQuestion);

    console.log("Generating answer...");

    const answer = await getTaskResult(answerTaskId);
    const fileName = `../../interview_prepare/answer_${Date.now()}.txt`;

    fs.writeFileSync(fileName, answer, "utf-8");

    console.log("Answer saved:", fileName);
    console.log("Answer:", answer);
    return `${userInput} interview que and it ans was File successfully create in interview_prepare folder`
}

export default interviewque