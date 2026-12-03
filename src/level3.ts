type Message = 
 | { role: "user"; content: string }
 | { role: "assistant"; tool_call: { id: string; name: string; arguments: string } }
 | { role: "tool"; toolCallId: string; content: string }
 
type ModelReply = 
    | { type: "tool_call"; id: string; name: string; arguments: string; }
    | { type: "text"; content: string; }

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
        const content = lastmessage.content;
        const parsedContent = JSON.parse(content);
        return {
            type: "text",
            content: 
            `
                The transaction amount is ${parsedContent.data.amount} ${parsedContent.data.currency} 
                and the status is ${parsedContent.data.status}.
            `,
        }
    }
    return {
        type: "text",
        content: "I can't help you with that."
    }
}

const tests: { messages: Message[]; expect: "tool_call" | "text"; id?: string; contains?: string }[] = [
  { messages: [{ role: "user", content: "status of payment 2" }], expect: "tool_call", id: "2" },
  { messages: [{ role: "user", content: "show my transactions" }], expect: "text" },
  { messages: [{ role: "user", content: "tell me a joke" }], expect: "text" },
  { messages: [{ role: "tool", toolCallId: "call_1", content: '{"ok": true, "data": { "amount":200,"currency":"KES","status":"PENDING" } }' }], expect: "text", contains: "PENDING" },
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
console.log(`Failed: ${failed}`);