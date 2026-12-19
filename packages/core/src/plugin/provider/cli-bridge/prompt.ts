export * as CliBridge from "./prompt.js"

import type { LanguageModelV3Prompt, LanguageModelV3StreamPart, LanguageModelV3Usage } from "@ai-sdk/provider"

/** Flattens an AI SDK v3 prompt into a single text prompt suitable for non-interactive CLI runners. */
export function flattenPrompt(prompt: LanguageModelV3Prompt): string {
  const sections: string[] = []
  for (const message of prompt) {
    if (message.role === "system") {
      if (message.content.trim()) sections.push(`[System]\n${message.content}`)
      continue
    }
    if (message.role === "user") {
      const parts = message.content
        .map((part) => (part.type === "text" ? part.text : ""))
        .filter((text) => text.length > 0)
      if (parts.length > 0) sections.push(parts.join("\n"))
      continue
    }
    if (message.role === "assistant") {
      const parts = message.content
        .map((part) => {
          if (part.type === "text") return part.text
          if (part.type === "tool-call") return `[Tool Call: ${part.toolName}] ${JSON.stringify(part.input)}`
          return ""
        })
        .filter((text) => text.length > 0)
      if (parts.length > 0) sections.push(`[Assistant]\n${parts.join("\n")}`)
      continue
    }
    if (message.role === "tool") {
      const parts = message.content.map((part) => {
        if (part.type === "tool-result") {
          const out = part.output
          return `[Tool Result: ${part.toolName}] ${typeof out === "string" ? out : JSON.stringify(out)}`
        }
        return ""
      })
      const text = parts.filter((item) => item.length > 0).join("\n")
      if (text) sections.push(text)
    }
  }
  return sections.join("\n\n").trim()
}

export function emptyUsage(inputTokens = 0, outputTokens = 0): LanguageModelV3Usage {
  return {
    inputTokens: {
      total: inputTokens,
      noCache: inputTokens,
      cacheRead: 0,
      cacheWrite: 0,
    },
    outputTokens: {
      total: outputTokens,
      text: outputTokens,
      reasoning: 0,
    },
  }
}

export function textFinishParts(inputTokens = 0, outputTokens = 0): LanguageModelV3StreamPart[] {
  return [
    {
      type: "finish",
      finishReason: { unified: "stop", raw: "stop" },
      usage: emptyUsage(inputTokens, outputTokens),
    },
  ]
}

export function extractOptionString(
  options: Readonly<Record<string, unknown>> | undefined,
  key: string,
): string | undefined {
  const value = options?.[key]
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined
}
