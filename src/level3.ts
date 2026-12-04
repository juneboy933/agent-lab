import { executeTool } from "./tools.js";

// Define the structure of a message in the conversation
type Message = 
 | { role: "user"; content: string }
 | { role: "assistant"; tool_call: { id: string; name: string; arguments: string } }
 | { role: "tool"; toolCallId: string; content: string }
 
// Define the structure of a model's reply
type ModelReply = 
    | { type: "tool_call"; id: string; name: string; arguments: string; }
    | { type: "text"; content: string; }

// Define the type of a model function
type Model = (messages: Message[]) => ModelReply;

const MAX_STEPS= 5;

// A simple fake model that looks for a transaction ID in the last user message, and calls the get_transaction tool with that ID. If the last message is from the tool, it returns a text message with the result.
function fakeModel(messages: Message[]): ModelReply {
    const lastmessage = messages[messages.length - 1];
    const regex = /payment\s+(\d+)/i;
    if (lastmessage?.role === "user"){
        const match = lastmessage.content.match(regex);
        if (match) {
            const transactionId = match[1];
            return {
                type: "tool_call",
                id: `call_${messages.length}`,
                name: "get_transaction",
                arguments: JSON.stringify({ transactionId: transactionId }),
            }
        }
    }

    if(lastmessage?.role === "tool"){
        let result;
        try {
            result = JSON.parse(lastmessage.content);
        } catch {
            return { type: "text", content: "Something went wrong reading the tool result."};
        }

        if(result?.ok) {
            return { type: "text", content: `The transaction amount is ${result.data.amount} ${result.data.currency} and the status is ${result.data.status}.`};
        }

        if (result?.errorCode === "NOT_FOUND") {
            return { type: "text", content: "The transaction was not found."};
        }
        return { type: "text", content: "Something went wrong looking that up." };
    }
    return {
        type: "text",
        content: "I can't help you with that."
    }
}

// A bad fake model that just keeps calling the same tool over and over again, to test the MAX_STEPS limit.
function loopingModel(messages: Message[]): ModelReply {
    return {
        type: "tool_call",
        id: `call_${messages.length}`,
        name: "get_transaction",
        arguments: JSON.stringify({ transactionId: "1" }),
    };
}

// A function that runs the agent with a given question and model.
function runAgent(question: string, model: Model = fakeModel): string {
    const messages: Message[] = [{ role: "user", content: question }];
    for (let i = 0; i < MAX_STEPS; i++) {
        const reply = model(messages);
        if (reply.type === "tool_call") {
            const toolResult = executeTool({ name: reply.name, arguments: reply.arguments });
            messages.push({ role: "assistant", tool_call: { id: reply.id, name: reply.name, arguments: reply.arguments }});
            messages.push({ role: "tool", toolCallId: reply.id, content: JSON.stringify(toolResult) });
        }
        if(reply.type === "text") return reply.content;
    }
    return "Gave up: too many steps.";
}

const tests: { messages: Message[]; expect: "tool_call" | "text"; id?: string; contains?: string }[] = [
  { messages: [{ role: "user", content: "status of payment 2" }], expect: "tool_call", id: "2" },
  { messages: [{ role: "user", content: "show my transactions" }], expect: "text" },
  { messages: [{ role: "user", content: "tell me a joke" }], expect: "text" },
  { messages: [{ role: "tool", toolCallId: "call_1", content: '{"ok": true, "data": { "amount":200,"currency":"KES","status":"PENDING" } }' }], expect: "text", contains: "PENDING" },
  { messages: [{ role: "tool", toolCallId: "call_1", content: '{"ok": false, "errorCode": "NOT_FOUND", "error": "Transaction not found" }' }], expect: "text", contains: "not found" },
  { messages: [{ role: "tool", toolCallId: "call_1", content: '{"ok": false, "errorCode": "INTERNAL_ERROR", "error": "Internal error" }' }], expect: "text", contains: "went wrong" },
  { messages: [{ role: "tool", toolCallId: "call_1", content: 'not json at all' }], expect: "text", contains: "went wrong" },
];

let failed = 0;

for (const test of tests) {
    const reply = fakeModel(test.messages);
    if(reply.type === "tool_call" && test.id !== undefined) {
        const parsedArgs = JSON.parse(reply.arguments);
        if(parsedArgs.transactionId !== test.id) {
            failed++;
            console.log("FAIL", "expected id:", test.id, "->", parsedArgs.transactionId);
        }
    }

    const actualType = reply.type === "tool_call" ? "tool_call" : "text";
    const pass = actualType === test.expect;
    if (!pass) failed++;

    if(reply.type === "text" && test.contains !== undefined && !reply.content.includes(test.contains)) {
        failed++;
        console.log("FAIL", "expected text to include '", test.contains, "' ->", reply.content);
    }

    console.log(pass ? "PASS" : "FAIL", "expected:", test.expect, "->", actualType);
}

let calls = 0;
const counting: Model = (m) => { calls++; return loopingModel(m); };

const answer = runAgent("anything", counting);

if(answer !== "Gave up: too many steps.") {
    failed++;
    console.log("FAIL", "expected: Gave up: too many steps. ->", answer);
} else {
    console.log("PASS", "expected: Gave up: too many steps. ->", answer);
}

if(calls !== MAX_STEPS) {
    failed++;
    console.log("FAIL", "expected calls:", MAX_STEPS, "->", calls);
} else {
    console.log("PASS", "expected calls:", MAX_STEPS, "->", calls);
}

console.log(runAgent("What is the status of payment 1?"));
console.log(runAgent("Tell me a joke."));
console.log(runAgent("What is the status of payment 99?"));

console.log(`Failed: ${failed}`);