// Fake models --- Test

import { callOllama, type Model } from "./ollama.js";

// success test
const successModel: Model = async (messages) => {
  const toolResultMessage = messages.find((message) => message.role === "tool");

  if (!toolResultMessage) {
    return {
      role: "assistant",
      content: "",
      tool_calls: [
        {
          id: "success_check",
          function: {
            name: "get_transaction",
            arguments: { transactionId: "1" },
          },
        },
      ],
    };
  }

  const result = JSON.parse(toolResultMessage.content);

  return {
    role: "assistant",
    content: 
        result.ok ? "Success check passed." : "Success check failed.",
  };
};

// not found test
const notFoundModel: Model = async (messages) => {
  const toolResultMessage = messages.find((message) => message.role === "tool");

  if (!toolResultMessage) {
    return {
      role: "assistant",
      content: "",
      tool_calls: [
        {
          id: "success_check",
          function: {
            name: "get_transaction",
            arguments: { transactionId: "99" },
          },
        },
      ],
    };
  }

  const result = JSON.parse(toolResultMessage.content);

  return {
    role: "assistant",
    content: 
        result.errorCode === 'NOT_FOUND' ? "Not-Found check passed." : "Not-Found check failed.",
  };
};

// tool limit check
let toolEnabledResponses = 0;
const toolLimitModel: Model = async (_messages, toolsEnabled = true) => {
    if(!toolsEnabled) {
        return {
            role: 'assistant',
            content: 'Tool limit reached'
        }
    }

    toolEnabledResponses++;

    return {
        role: 'assistant',
        content: '',
        tool_calls: [
            {
                id: 'tool_limit_check',
                function: {
                    name: 'get_transaction',
                    arguments: { transactionId: "1"}
                }
            }
        ]
    }
}

// multiple tool call rejected check
const multipleToolCallModel: Model = async (_messages, toolsEnabled = true) => {
    if(!toolsEnabled) {
        return {
            role: 'assistant',
            content: 'I can only process one tool call at a time',
            tool_calls: []
        }
    }
    return {
        role: 'assistant',
        content: '',
        tool_calls: [
            {
                id: 'get-transaction',
                function: {
                    name: 'get_transaction',
                    arguments: {transactionId: "1"}
                }
            },
            {
                id: 'list-transactions',
                function: {
                    name: 'list_transactions',
                    arguments: { status: 'PENDING' },
                }
            }
        ]
    }
}

function check(name: string, passed: boolean) {
    if(passed) {
        console.log(`PASSED: ${name}`)
    } else {
        console.error(`FAILED: ${name}`);
    }
}

async function main() {
    const successAnswer = await callOllama("Check payment 1", successModel);
    check("success result reaches the model", successAnswer === "Success check passed.");

    const notFoundAnswer = await callOllama("Check payment 1", notFoundModel);
    check("NOT_FOUND reaches the model", notFoundAnswer === "Not-Found check passed.");

    const limitAnswer = await callOllama("Check payment 1", toolLimitModel);
    check(
        "tool limit stops after five executions",
        limitAnswer === "Tool limit reached" && toolEnabledResponses === 6,
    );

  let multipleCallsStopped = false;

    try {
        await callOllama(
            "Check payment 1 and list pending transactions",
            multipleToolCallModel,
        );
    } catch (error) {
        multipleCallsStopped =
        error instanceof Error &&
        error.message === "This agent currently handles one tool at a time.";
    }

    check("multiple tool calls are rejected", multipleCallsStopped);
}

main().catch((error) => console.error(error));