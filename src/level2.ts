type ToolResult = 
 | { ok: true; data: any }
 | { ok: false; errorCode: ErrorCode; error: string };

type ErrorCode =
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

const defineTools: Tool[] = [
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

function executeTool(call: { name: string; arguments: string }): ToolResult {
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

const cases: { name: string; arguments: string; expected: "OK" | ErrorCode }[] = [
  { name: "get_transaction", arguments: '{"transactionId":"1"}', expected: "OK" },
  { name: "get_transaction", arguments: '{"transactionId":"99"}', expected: "NOT_FOUND" },
  { name: "get_transaction", arguments: '{"transactionId":1}', expected: "INVALID_ARGUMENTS" },
  { name: "get_transaction", arguments: '{}', expected: "INVALID_ARGUMENTS" },
  { name: "get_transaction", arguments: 'null', expected: "INVALID_ARGUMENTS" },
  { name: "get_transaction", arguments: '{bad json', expected: "INVALID_JSON" },
  { name: "get_transaction", arguments: '[]', expected: "INVALID_ARGUMENTS" },
  { name: "delete_transaction", arguments: '{}', expected: "UNKNOWN_TOOL" },
  { name: "list_transactions", arguments: '{"status":"COMPLETED"}', expected: "OK" },
  { name: "list_transactions", arguments: '{"status":"PENDING"}', expected: "OK" },
  { name: "list_transactions", arguments: '{"status":"DONE"}', expected: "INVALID_ARGUMENTS" },
  { name: "list_transactions", arguments: '{"status":123}', expected: "INVALID_ARGUMENTS" },
  { name: "list_transactions", arguments: '{}', expected: "INVALID_ARGUMENTS" },
  { name: "list_transactions", arguments: 'null', expected: "INVALID_ARGUMENTS" },
  { name: "list_transactions", arguments: '{bad json', expected: "INVALID_JSON" },
  { name: "list_transactions", arguments: '[]', expected: "INVALID_ARGUMENTS" },
  { name: "list_transactions", arguments: '{"status":"CANCELLED"}', expected: "OK"}
];

let failed = 0;
for (const c of cases) {
  const result = executeTool(c);
  const actual = result.ok ? "OK" : result.errorCode;
  const pass = actual === c.expected;
  if (!pass) failed++;
  console.log(pass ? "PASS" : "FAIL", c.name, c.arguments, "->", actual);
}

const masking = executeTool({name: 'get_transaction', arguments: '{"transactionId": "1"}'});
if(masking.ok && masking.data.phoneNumber !== '254700000001'){
    console.log('PASS the phone number is masked:', masking.data.phoneNumber);
} else {
    failed++;
    console.log('FAIL the phone number is not masked:', masking.ok ? masking.data.phoneNumber : 'no data');
}

const listed = executeTool({ name: "list_transactions", arguments: '{"status":"COMPLETED"}' });
if (listed.ok && listed.data.length > 0 && listed.data.every((t: any) => t.phoneNumber !== '254700000001')) {
    console.log("PASS list phones are masked");
} else {
    failed++;
    console.log("FAIL list phones are masked");
}

console.log(failed === 0 ? "ALL PASS" : `${failed} FAILED`);