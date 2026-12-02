import { executeTool, type ErrorCode } from "./tools.js";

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