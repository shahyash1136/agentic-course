import "dotenv/config";
import { Agent, tool, run } from "@openai/agents";
import { int, z } from "zod";
import axios from "axios";
import { Resend } from "resend";
import readline from "node:readline/promises";

const resend = new Resend(process.env.RESEND_API_KEY);

const getWeatherTool = tool({
  name: "get_weather",
  description: "returns the current weather information for the given city",
  parameters: z.object({
    city: z.string().describe("name of the city"),
  }),
  execute: async function ({ city }) {
    const url = `https://wttr.in/${city.toLowerCase()}?format=%C+%t`;
    const response = await axios.get(url, { responseType: "text" });
    return `The weather of ${city} is ${response.data}`;
  },
});

const sendEmailTool = tool({
  name: "send_email_tool",
  description:
    "Send an email to the user with the provided subject and HTML body.",
  parameters: z.object({
    toEmail: z.string().describe("email address to"),
    subject: z.string().describe("The subject of the email"),
    html: z.string().describe("The HTML body of the email"),
  }),
  needsApproval: true,
  execute: async ({ toEmail, subject, html }) => {
    const response = await resend.emails.send({
      from: "Acme <onboarding@resend.dev>",
      to: toEmail,
      subject,
      html,
    });

    if (response.error) {
      return `Failed to send email: ${response.error.message ?? JSON.stringify(response.error)}`;
    }

    return `Email successfully sent to ${toEmail}. Message ID: ${response.data.id}`;
  },
});

const agent = new Agent({
  name: "Weather Email Agent",
  instructions: `You're an expert agent in getting weather info and sending emails to the user. Use the weather tool to fetch weather and the email tool to send the email when asked.`,
  tools: [getWeatherTool, sendEmailTool],
});

async function askForUserConfirmation(question: string) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const answer = await rl.question(`${question} (y/n): `);
  const normalizedAnswer = answer.toLowerCase();
  rl.close();
  return normalizedAnswer === "y" || normalizedAnswer === "yes";
}

async function main(query = "") {
  let result = await run(agent, query);

  let hasInterruptions = result.interruptions.length > 0;
  while (hasInterruptions) {
    const currentState = result.state;
    for (const interrupt of result.interruptions) {
      if (interrupt.type === "tool_approval_item") {
        const isAllowed = await askForUserConfirmation(
          `Agent ${interrupt.agent.name} is asking for calling tool ${interrupt.name} with agrs ${interrupt.arguments}`,
        );
        if (isAllowed) {
          currentState.approve(interrupt);
        } else {
          currentState.reject(interrupt);
        }
        result = await run(agent, currentState);
        hasInterruptions = result.interruptions.length > 0;
      }
    }
  }

  console.log(`Result:`, result.finalOutput);
}

main(`What is the weather in Mumbai and send me on shahyash1136@gmail.com`);
