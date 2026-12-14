import { callOllama } from "./ollama.js";

callOllama("What is the status of payment 1?")
  .then((answer) => console.log(answer))
  .catch((error) => console.error(error));
