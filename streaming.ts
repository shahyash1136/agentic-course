import "dotenv/config";
import { Agent, run, tool } from "@openai/agents";
import { z } from "zod";

const agent = new Agent({
  name: "Storyteller",
  instructions:
    "You are a storyteller. You will be given a topic and you will tell a story about it.",
});

async function* streamOutput(q: string) {
  const result = await run(agent, q, {
    stream: true,
  });
  const stream = result.toTextStream();

  for await (const val of stream) {
    yield { isCompleted: false, value: val };
  }

  yield { isCompleted: true, value: result.finalOutput };
}

/* async function main(query: string) {
  const result = await run(agent, query, {
    stream: true,
  });
//   const stream = result.toTextStream();

//   for await (const val of stream) {
//     console.log(val);
//   }
  result.toTextStream({ compatibleWithNodeStreams: true }).pipe(process.stdout);
} */

async function main(query: string) {
  for await (const o of streamOutput(query)) {
    console.log(o);
  }
}

main("In 300 words tell me story about macbook");
