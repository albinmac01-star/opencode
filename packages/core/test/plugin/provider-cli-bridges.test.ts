import { describe, expect, test } from "bun:test"
import {
  parseAntigravityEventLine,
  parseAntigravityModelsOutput as parseModelsOutput,
  parseCodexEventLine,
} from "../../src/plugin/provider/cli-bridge/parsers.js"
import { CliBridge } from "../../src/plugin/provider/cli-bridge/prompt.js"

describe("CliBridge.flattenPrompt", () => {
  test("flattens system, user, and assistant messages", () => {
    const out = CliBridge.flattenPrompt([
      { role: "system", content: "You are concise." },
      { role: "user", content: [{ type: "text", text: "Hello" }] },
      { role: "assistant", content: [{ type: "text", text: "Hi there" }] },
    ])
    expect(out).toBe("[System]\nYou are concise.\n\nHello\n\n[Assistant]\nHi there")
  })
})

describe("codex-cli parser", () => {
  test("extracts agent_message text", () => {
    expect(
      parseCodexEventLine(JSON.stringify({ type: "item.completed", item: { type: "agent_message", text: "Done." } })),
    ).toEqual({ text: "Done." })
  })

  test("extracts turn usage", () => {
    expect(
      parseCodexEventLine(JSON.stringify({ type: "turn.completed", usage: { input_tokens: 120, output_tokens: 45 } })),
    ).toEqual({ inputTokens: 120, outputTokens: 45 })
  })

  test("extracts error messages", () => {
    expect(parseCodexEventLine(JSON.stringify({ type: "error", message: "Not logged in" }))).toEqual({
      error: "Not logged in",
    })
  })
})

describe("antigravity-cli parser", () => {
  test("parses tab-separated agy models output", () => {
    const stdout = [
      "Fetching available models...",
      "gemini-helium-high\tGemini Helium (High)",
      "gemini-4-hydrogen-medium\tGemini Hydrogen (Medium)",
    ].join("\n")
    expect(parseModelsOutput(stdout)).toEqual([
      { id: "gemini-helium-high", name: "Gemini Helium (High)" },
      { id: "gemini-4-hydrogen-medium", name: "Gemini Hydrogen (Medium)" },
    ])
  })

  test("extracts stream delta and error", () => {
    expect(parseAntigravityEventLine(JSON.stringify({ type: "text_delta", delta: "hi" }))).toEqual({ text: "hi" })
    expect(parseAntigravityEventLine(JSON.stringify({ type: "error", message: "auth expired" }))).toEqual({
      error: "auth expired",
    })
  })
})
