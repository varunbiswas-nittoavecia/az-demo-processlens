/**
 * Azure Function: generate-diagram
 * HTTP Trigger — POST /api/generate-diagram
 * 
 * Proxies requests to Anthropic API so the API key stays server-side.
 * Deploy to Azure Functions (Consumption plan = free tier).
 * 
 * Environment variable required:
 *   ANTHROPIC_API_KEY=sk-ant-...
 */

const Anthropic = require("@anthropic-ai/sdk");

const DIAGRAM_INSTRUCTIONS = {
  flowchart: `Create a Mermaid FLOWCHART (flowchart TD) showing the step-by-step process flow. Use decision diamonds (shape: {}) for choices, rectangles for steps, and rounded rectangles (shape: ([...])) for start/end nodes.`,
  sequence: `Create a Mermaid SEQUENCE DIAGRAM (sequenceDiagram) showing interactions between all participants/actors mentioned in the transcript. Use notes and activations where appropriate.`,
  stateDiagram: `Create a Mermaid STATE DIAGRAM (stateDiagram-v2) showing all states and transitions described in the transcript.`,
  journey: `Create a Mermaid USER JOURNEY diagram (journey) showing the user/customer journey described in the transcript. Include a title and multiple sections.`,
  mindmap: `Create a Mermaid MINDMAP (mindmap) showing the key concepts and their hierarchical relationships from the transcript.`,
};

module.exports = async function (context, req) {
  // CORS headers
  context.res = {
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  };

  if (req.method === "OPTIONS") {
    context.res.status = 204;
    context.res.body = "";
    return;
  }

  if (req.method !== "POST") {
    context.res.status = 405;
    context.res.body = JSON.stringify({ error: "Method not allowed" });
    return;
  }

  const { transcript, diagramType } = req.body || {};

  if (!transcript || !diagramType) {
    context.res.status = 400;
    context.res.body = JSON.stringify({ error: "Missing transcript or diagramType" });
    return;
  }

  if (!DIAGRAM_INSTRUCTIONS[diagramType]) {
    context.res.status = 400;
    context.res.body = JSON.stringify({ error: "Invalid diagramType" });
    return;
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const message = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: `You are a process analysis expert. Analyze this transcript and ${DIAGRAM_INSTRUCTIONS[diagramType]}

TRANSCRIPT:
${transcript}

RULES:
1. Return ONLY the raw Mermaid diagram code — no markdown fences, no explanation, no preamble.
2. Keep node labels concise (max 6 words).
3. Make the diagram accurate to the actual process described.
4. Use proper Mermaid syntax that will render without errors.
5. Include at least 5 nodes/steps.`,
        },
      ],
    });

    const code = message.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .replace(/```(?:mermaid)?/g, "")
      .trim();

    context.res.status = 200;
    context.res.body = JSON.stringify({ code });
  } catch (err) {
    context.log.error("Anthropic API error:", err);
    context.res.status = 500;
    context.res.body = JSON.stringify({ error: err.message || "Failed to generate diagram" });
  }
};
