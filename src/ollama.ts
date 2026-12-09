import { ollamaTools, executeTool } from './tools.js';

const MAX_STEP = 5;

async function askOllama (messages: object[]) {
    const response = await fetch('http://localhost:11434/api/chat', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            model: 'qwen2.5:3b',
            messages: messages,
            tools: ollamaTools,
            stream: false,
        })
    });
    const data = await response.json();
    return data.message;
}

async function callOllama (question: string) {
    // 1. Initialize the message list with user's question
    const messages = [
        { role: 'user', content: question},
    ];    

    for (let i = 0; i < MAX_STEP; i++) {
        const data =  await askOllama(messages);
        // console.log(data);

        const toolCall = data?.tool_calls?.[0];
        if (!toolCall) {
            return data.content;
        }

        const name = toolCall?.function?.name;
        const argument = JSON.stringify(toolCall?.function?.arguments);
        console.log('argument: ', argument);

        const result = await executeTool({ name, arguments: argument });
        messages.push(data);
        messages.push({
            role: "tool",
            tool_name: name,
            content: JSON.stringify(result),
        });

        console.log(messages);
    }

    return 'Too many steps.';    
}

callOllama('Show me my pending transactions.')
.then(answer => console.log(answer))
.catch(err => console.error('Error calling Ollama:', err));