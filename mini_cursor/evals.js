import { runAgent,toolLog } from "./Agent";

// This is evals test case
async function main(userText) {
  console.log("Mini Cursor ready. Type what you want to build (or 'exit').\n");
  while (true) {
    try {
      const answer = await runAgent(userText);
      console.log(`\nAgent > ${answer}\n`);
      break;
    } catch (e) {
      console.log(`\nError: ${e.message}\n`);
    }
  }
}

main()

const cases = [
    {
    task: "use the coding assistant to generate a javascript script that logs hello world, save it as script.js, then read it back",
    check: ["script.js"],
    tools: ["coding_assistant", "create_file", "read_file"],
    types: ["js"],                       // expected file_type per coding_assistant call
    promptHas: [["hello", "world"]],     // keywords expected in each prompt
},
{
    task: "use the coding assistant to generate css that centers a heading with a blue background, save it as style.css, then read it back",
    check: ["style.css"],
    tools: ["coding_assistant", "create_file", "read_file"],
    types: ["css"],
    promptHas: [["center", "blue"]],
  },
];

let score = 0;
let total = 0;

function pass(msg) { score++; total++; console.log("PASS", msg); }
function fail(msg) { total++; console.log("FAIL", msg); }

// Validate one call's args against the schema in `tools`
function validateArgs(call) {
    const def = tools.find((t) => t.name === call.name);
    if (!def) return [`unknown tool "${call.name}"`];
    
    const errors = [];
    const { properties, required = [] } = def.parameters;
    const args = call.args ?? {};
    
    for (const key of required) {
        if (args[key] === undefined || args[key] === "") errors.push(`missing "${key}"`);
    }
    for (const [key, spec] of Object.entries(properties)) {
        if (args[key] === undefined) continue;
        if (spec.type === "string" && typeof args[key] !== "string")
            errors.push(`"${key}" must be a string`);
        if (spec.enum && !spec.enum.includes(args[key]))
            errors.push(`"${key}"="${args[key]}" not in [${spec.enum.join(", ")}]`);
    }
    return errors;
}

for (const c of cases) {
  toolLog.length = 0;
  await main(c.task);
  
  console.log(`\nTask: ${c.task}`);
  
  // 1) Schema check on every tool call
  toolLog.forEach((call, i) => {
      const errors = validateArgs(call);
      if (errors.length === 0) pass(`schema #${i + 1} ${call.name}`);
      else fail(`schema #${i + 1} ${call.name}: ${errors.join("; ")}`);
    });
    
    // 2) coding_assistant: file_type and prompt checks
    const assistantCalls = toolLog.filter((t) => t.name === "coding_assistant");
    (c.types ?? []).forEach((expectedType, i) => {
        const call = assistantCalls[i];
        if (!call) return fail(`coding_assistant call #${i + 1} missing`);
        
        // file_type correct?
        if (call.args.file_type === expectedType)
            pass(`file_type #${i + 1}: ${expectedType}`);
        else
            fail(`file_type #${i + 1}: expected "${expectedType}", got "${call.args.file_type}"`);
        
        // prompt is a real description (not empty / one word)
    const prompt = String(call.args.prompt ?? "");
    if (prompt.trim().split(/\s+/).length >= 5) pass(`prompt #${i + 1} is detailed`);
    else fail(`prompt #${i + 1} too short: "${prompt}"`);
    
    // prompt has the expected keywords
    const words = c.promptHas?.[i] ?? [];
    const missing = words.filter((w) => !prompt.toLowerCase().includes(w));
    if (missing.length === 0) pass(`prompt #${i + 1} keywords`);
    else fail(`prompt #${i + 1} missing keywords: ${missing.join(", ")}`);
});

  // 3) Saved file extension matches the file_type that was generated
  const extFor = { html: ".html", css: ".css", js: ".js" };
  const created = toolLog.filter((t) => t.name === "create_file");
  assistantCalls.forEach((call, i) => {
      const file = created[i]?.args?.file_name;
      const ext = extFor[call.args.file_type];
      if (file && ext && file.endsWith(ext)) pass(`extension #${i + 1}: ${file}`);
      else fail(`extension #${i + 1}: file_type "${call.args.file_type}" saved as "${file}"`);
    });
    
    // 4) File creation order
    const names = created.map((t) => t.args.file_name);
    let last = -1;
    for (const file of c.check) {
        const pos = names.indexOf(file);
        if (pos === -1) fail(`file ${file} missing`);
        else if (pos < last) fail(`file ${file} wrong order`);
        else pass(`file ${file}`);
        last = pos;
    }
    
    // 5) Tool order
    c.tools.forEach((expected, i) => {
        const actual = toolLog[i]?.name;
        if (actual === expected) pass(`tool #${i + 1}: ${expected}`);
        else fail(`tool #${i + 1}: expected "${expected}", got "${actual ?? "none"}"`);
    });
    
    // 6) Extra tool calls
    if (toolLog.length > c.tools.length) {
        console.log("WARN extra tools:", toolLog.slice(c.tools.length).map((t) => t.name).join(", "));
    }
}

console.log(`\nScore: ${score}/${total}`);