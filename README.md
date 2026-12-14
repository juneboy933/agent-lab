# Agent Lab

A small TypeScript project for learning how an LLM agent loop works. It uses a local Ollama model and a mock transaction service so the tool flow is easy to inspect.

## What this project demonstrates

- A tool schema tells the model which tools exist and what arguments they accept.
- The model can request a tool, but the TypeScript application validates the request and executes the actual function.
- The tool result is added to the conversation, and the model uses it to write a user-facing answer.
- The loop allows up to five tool executions. If the model asks for another tool after that, the app sends a limit result and makes one final model request with tools disabled.
- The loop stops with an error if the model requests more than one tool in a response.
- Tool results include success and expected error cases such as a missing transaction. Transaction phone numbers are masked before being returned.

The transactions are hard-coded demo data. This project is for learning and is not connected to a payment provider or intended for real users.

## Requirements

- Node.js and npm
- Ollama running locally
- The `qwen2.5:3b` model available in Ollama

Download the model if needed:

```bash
ollama pull qwen2.5:3b
```

Install the project dependencies:

```bash
npm install
```

## Run the live Ollama demo

Make sure Ollama is running, then run:

```bash
npx tsx src/ollama-demo.ts
```

Change the question in `src/ollama-demo.ts` to try another request.

## Run the offline loop checks

These scripted checks use the same agent loop without contacting Ollama:

```bash
npx tsx src/ollama-loop-checks.ts
```

The checks cover a successful lookup, a missing transaction, the five-tool limit, and rejection of multiple tool calls.

## Project files

- `src/tools.ts` defines the demo tools, validates their arguments, executes them, and masks phone numbers.
- `src/ollama.ts` calls Ollama and runs the bounded tool loop.
- `src/ollama-demo.ts` starts a live request through the loop.
- `src/ollama-loop-checks.ts` runs deterministic offline checks with scripted model responses.
- `src/level1.ts`, `src/level2.ts`, and `src/level3.ts` contain earlier exercises for learning tool calls and agent loops.

## Current limitations

- The model may return an incomplete or incorrect natural-language answer, even after tools return correct data.
- Only one tool call per model response is supported; multiple calls stop with an error.
- The model request and response types are checked at runtime at the Ollama boundary, but this is a learning demo rather than a production service.
- The data store is in memory and contains only sample transactions.
