type ToolResult = 
 | { ok: true; data: any }
 | { ok: false; errorCode: ErrorCode; error: string };

type ErrorCode =
  | "UNKNOWN_TOOL" | "INVALID_JSON" | "INVALID_ARGUMENTS"
  | "NOT_FOUND" | "INTERNAL_ERROR";

const transactions = [
    { 
        id: '1', 
        amount: 100, 
        date: '2023-01-01', 
        status: 'COMPLETED',
        currency: 'KES',
        phoneNumber: '254700000001',
    },
    { 
        id: '2', 
        amount: 200, 
        date: '2023-01-02',
        status: 'PENDING',
        currency: 'KES',
        phoneNumber: '254700000001', 
    },
    { 
        id: '3', 
        amount: 300, 
        date: '2023-01-03', 
        status: 'FAILED',
        currency: 'KES',
        phoneNumber: '254700000001', 
    }
];

const definition = {
    name: 'get_transaction',
    description: 'Look up one transaction by its ID. Use when the user asks about a payment\'s status, amount or date. Returns amount, currency, status, date and a masked phone number.',
    parameters: {
        type: 'object',
        properties: { transactionId: { type: 'string'}},
        required: ["transactionId"],
    },
    validate: (args: any) => {
        if (!args || typeof args !== 'object' || Array.isArray(args)) {
            return false;
        }
        const { transactionId } = args;
        return typeof transactionId === 'string';
    },
    handler: getTransaction,
}

function maskPhone(phoneNumber: string): string {
    if (phoneNumber.length <= 7) {
        return '*'.repeat(phoneNumber.length);
    }

    const firstFour = phoneNumber.slice(0, 4);
    const lastThree = phoneNumber.slice(-3);
    const middle = '*'.repeat(phoneNumber.length - 7);
    return `${firstFour}${middle}${lastThree}`;
}

function getTransaction(transactionId: string): ToolResult {
    // throw new Error('Simulated internal error for testing purposes');

    const transaction = transactions.find(t => t.id === transactionId);
    if (!transaction) {
        return { ok: false, errorCode: "NOT_FOUND", error: 'Transaction not found' };
    }
    return { 
        ok: true, 
        data: {
            id: transaction.id,
            amount: transaction.amount,
            currency: transaction.currency,
            status: transaction.status,
            date: transaction.date,
            phoneNumber: maskPhone(transaction.phoneNumber),
        } 
    };
}

function executeTool(call: { name: string; arguments: string }): ToolResult {
    const { name, arguments: args } = call;
    if (name !== definition.name) {
        return { ok: false, errorCode: "UNKNOWN_TOOL", error: 'Invalid tool name' };
    }

    let parsedArgs;

    try {
        parsedArgs = JSON.parse(args);
    } catch (error) {
        return { ok: false, errorCode: "INVALID_JSON", error: 'Invalid JSON in arguments' };
    }

    if (!parsedArgs || typeof parsedArgs !== 'object' || Array.isArray(parsedArgs)) {
        return { ok: false, errorCode: "INVALID_ARGUMENTS", error: 'Invalid arguments' };
    }

    const { transactionId } = parsedArgs;
    if (typeof transactionId !== 'string') {
        return { ok: false, errorCode: "INVALID_ARGUMENTS", error: 'Invalid transactionId' };
    }

    try {
        return definition.handler(transactionId);
    } catch (error) {
        console.error('Error executing tool:', error);
        return { ok: false, errorCode: "INTERNAL_ERROR", error: 'Internal error occurred' };
    }
}

const calls: { name: string; arguments: string }[] = [
  { name: "get_transaction", arguments: '{"transactionId":"1"}' },
  { name: "get_transaction", arguments: '{"transactionId":"99"}' },
  { name: "get_transaction", arguments: '{"transactionId":1}' },
  { name: "get_transaction", arguments: '{}' },
  { name: "get_transaction", arguments: 'null' },
  { name: "get_transaction", arguments: '{bad json' },
  { name: "delete_transaction", arguments: '{}' },
  { name: "get_transaction", arguments: '[]' },
];

for (const call of calls) {
    console.log(`Calling tool: ${call.name} with arguments: ${call.arguments}`);
    console.log(executeTool(call));
}