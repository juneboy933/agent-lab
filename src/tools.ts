export type ToolResult = 
 | { ok: true; data: any }
 | { ok: false; errorCode: ErrorCode; error: string };

export type ErrorCode =
  | "UNKNOWN_TOOL" | "INVALID_JSON" | "INVALID_ARGUMENTS"
  | "NOT_FOUND" | "INTERNAL_ERROR";

type Tool = {
    name: string;
    description: string;
    parameters: {
        type: string;
        properties: Record<string, { type: string; enum?: string[] }>;
        required: string[];
    };
    validate: (args: Record<string, unknown>) => boolean;
    handler: (args: any) => ToolResult;
}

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

const STATUSES = ['COMPLETED', 'PENDING', 'FAILED', 'CANCELLED'];

export const defineTools: Tool[] = [
    {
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
    },
    {
        name: 'list_transactions',
        description: 'List all transactions. Use when the user asks for a summary of their transactions and they provide the transaction status. Returns a list of transactions with their ID, amount, currency, status, date and a masked phone number.',
        parameters: {
            type: 'object',
            properties: { status: { type: 'string', enum: STATUSES } },
            required: ["status"],
        },
        validate: (args: any) => {
            if (!args || typeof args !== 'object' || Array.isArray(args) || !('status' in args)) {
                return false;
            }
            const { status } = args;
            return typeof status === 'string' && STATUSES.includes(status);
        },
        handler: listTransactions,
    }
]

function maskPhone(phoneNumber: string): string {
    if (phoneNumber.length <= 7) {
        return '*'.repeat(phoneNumber.length);
    }

    const firstFour = phoneNumber.slice(0, 4);
    const lastThree = phoneNumber.slice(-3);
    const middle = '*'.repeat(phoneNumber.length - 7);
    return `${firstFour}${middle}${lastThree}`;
}

function toPublic(t: (typeof transactions)[number]) {
    return {
        id: t.id,
        amount: t.amount,
        currency: t.currency,
        status: t.status,
        date: t.date,
        phoneNumber: maskPhone(t.phoneNumber),
    }
};

export const ollamaTools = defineTools.map(({ name, description, parameters }) => ({
    type: "function" as const,
    function: { name, description, parameters },
}));

function getTransaction({transactionId}: { transactionId: string }): ToolResult {
    // throw new Error('Simulated internal error for testing purposes');

    const transaction = transactions.find(t => t.id === transactionId);
    if (!transaction) {
        return { ok: false, errorCode: "NOT_FOUND", error: 'Transaction not found' };
    }
    return { 
        ok: true, 
        data: toPublic(transaction),
    };
}

function listTransactions({status}: { status: string }): ToolResult {
    const filteredTransactions = transactions.filter(t => t.status === status);
    const data = filteredTransactions.map(t => toPublic(t));
    return { ok: true, data };
}

export function executeTool(call: { name: string; arguments: string }): ToolResult {
    const { name, arguments: args } = call;
    const tool = defineTools.find(t => t.name === name);
    if (!tool) {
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

    const validate = tool.validate(parsedArgs);
    if (!validate) {
        return { ok: false, errorCode: "INVALID_ARGUMENTS", error: 'Invalid arguments' };
    }

    try {
        return tool.handler(parsedArgs);
    } catch (error) {
        console.error('Error executing tool:', error);
        return { ok: false, errorCode: "INTERNAL_ERROR", error: 'Internal error occurred' };
    }
}
