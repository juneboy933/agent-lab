import { ollamaTools, executeTool } from './tools.js';

const MAX_TOOLS_EXECUTIONS = 5;

type OllamaToolCall = {
    id: string;
    function: {
        index?: number;
        name: string;
        arguments: Record< string, unknown>;
    }
}

type UserMessage = {
    role: 'user';
    content: string;
}

type AssistantMessage = {
    role: 'assistant';
    tool_calls?: OllamaToolCall[];
    content: string;
}

type ToolMessage = {
    role: 'tool';
    tool_name: string;
    content: string;
}

type Message = UserMessage | AssistantMessage | ToolMessage;

export type Model = (messages: Message[], toolsEnabled?: boolean) => Promise<AssistantMessage>;

async function askOllama (
    messages: Message[],
    toolsEnabled = true,
) {
    const response = await fetch('http://localhost:11434/api/chat', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            model: 'qwen2.5:3b',
            messages: messages,
            tools: toolsEnabled ? ollamaTools : [],
            stream: false,
        })
    });

    if(!response.ok) {
        throw new Error(`Ollama request failed: ${response.status}`);
    }

    const data: unknown = await response.json();
    // console.log('Ollama data: ', data);

    if (
        typeof data !== 'object' ||
        data === null ||
        !('message' in data)
    ) {
        throw new Error('Ollama returned an unexpected response');
    }

    const message: unknown = data.message;
    if (
        typeof message !== 'object' ||
        message === null ||
        !('role' in message) ||
        message.role !== 'assistant' ||
        !('content' in message) ||
        typeof message.content !== 'string'
    ) {
        throw new Error('Ollama returned an unexpected response');
    }

    if ("tool_calls" in message) {
        if (!Array.isArray(message.tool_calls)) {
            throw new Error("Ollama returned invalid tool calls");
        }

        for (const toolCall of message.tool_calls) {
            if (
                typeof toolCall !== "object" ||
                toolCall === null ||
                !("id" in toolCall) ||
                typeof toolCall.id !== "string" ||
                !("function" in toolCall) ||
                typeof toolCall.function !== "object" ||
                toolCall.function === null ||
                !("name" in toolCall.function) ||
                typeof toolCall.function.name !== "string" ||
                !("arguments" in toolCall.function) ||
                typeof toolCall.function.arguments !== "object" ||
                toolCall.function.arguments === null ||
                Array.isArray(toolCall.function.arguments)
            ) {
            throw new Error("Ollama returned an invalid tool call");
            }
        }
    }

    return message as AssistantMessage;
}

export async function callOllama (question: string, model: Model = askOllama): Promise <string> {
    // 1. Initialize the message list with user's question
    const messages: Message[] = [
        { role: 'user', content: question},
    ];
    let toolExecutions = 0;

    for (let responseCount = 0; responseCount <= MAX_TOOLS_EXECUTIONS; responseCount++) {
        const assistantMessage =  await model(messages);
        // console.log(data);

        const toolCalls = assistantMessage?.tool_calls ?? [];
        if(toolCalls.length > 1) {
            throw new Error('This agent currently handles one tool at a time.');
        }

        const toolCall = toolCalls[0];
        // No tool call means model returned a text message
        if (!toolCall) {
            return assistantMessage.content;
        }

        const name = toolCall?.function?.name;

        if (toolExecutions >= MAX_TOOLS_EXECUTIONS) {
            messages.push(assistantMessage);
            messages.push({
                role: 'tool',
                tool_name: name,
                content: JSON.stringify({
                    ok: false,
                    errorCode: 'TOOL_LIMIT_REACHED',
                    error: 'The tool-use limit was reached. Explain this to the user.'
                })
            });

            const finalMessage = await model(messages, false);
            return finalMessage.content || "I reached the tool-use limit.";
        }

        const argument = JSON.stringify(toolCall?.function?.arguments);

        toolExecutions++;

        const result = executeTool({ name, arguments: argument });

        messages.push(assistantMessage);
        messages.push({
            role: "tool",
            tool_name: name,
            content: JSON.stringify(result),
        });

        // console.log(messages);
    }

    return 'Model response limit reached.';
}

// callOllama("What is the status of payment 1?", askOllama)
// .then((answer) => console.log(answer))
// .catch((err) => console.error(err));