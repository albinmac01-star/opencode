export interface ParsedStreamEvent {
  readonly text?: string
  readonly reasoning?: string
  readonly inputTokens?: number
  readonly outputTokens?: number
  readonly error?: string
}

export interface DiscoveredModel {
  readonly id: string
  readonly name: string
}

/** Parses one JSONL line emitted by `codex exec --json`. */
export function parseCodexEventLine(line: string): ParsedStreamEvent {
  const trimmed = line.trim()
  if (!trimmed) return {}
  let parsed: Record<string, unknown>
  try {
    const value: unknown = JSON.parse(trimmed)
    if (!value || typeof value !== "object") return {}
    parsed = value as Record<string, unknown>
  } catch {
    return {}
  }

  const type = typeof parsed.type === "string" ? parsed.type : ""
  if (type === "error" || type === "turn.failed") {
    const msg =
      typeof parsed.message === "string"
        ? parsed.message
        : parsed.error && typeof parsed.error === "object" && "message" in parsed.error
          ? String((parsed.error as { message?: unknown }).message ?? "Codex CLI error")
          : "Codex CLI error"
    return { error: msg }
  }

  if (type === "item.completed" && parsed.item && typeof parsed.item === "object") {
    const item = parsed.item as Record<string, unknown>
    if (item.type === "agent_message" && typeof item.text === "string" && item.text.length > 0) {
      return { text: item.text }
    }
  }

  if (type === "turn.completed" && parsed.usage && typeof parsed.usage === "object") {
    const usage = parsed.usage as Record<string, unknown>
    return {
      inputTokens: typeof usage.input_tokens === "number" ? usage.input_tokens : 0,
      outputTokens: typeof usage.output_tokens === "number" ? usage.output_tokens : 0,
    }
  }

  return {}
}

/** Parses one NDJSON line emitted by `agy -p --output-format stream-json`. */
export function parseAntigravityEventLine(line: string): ParsedStreamEvent {
  const trimmed = line.trim()
  if (!trimmed) return {}
  let parsed: Record<string, unknown>
  try {
    const value: unknown = JSON.parse(trimmed)
    if (!value || typeof value !== "object") return {}
    parsed = value as Record<string, unknown>
  } catch {
    return {}
  }

  const type = typeof parsed.type === "string" ? parsed.type : ""
  if (type === "error") {
    const msg =
      typeof parsed.message === "string"
        ? parsed.message
        : typeof parsed.error === "string"
          ? parsed.error
          : "Antigravity CLI error"
    return { error: msg }
  }

  if (type === "text_delta" || type === "delta") {
    const delta = typeof parsed.delta === "string" ? parsed.delta : typeof parsed.text === "string" ? parsed.text : ""
    return delta ? { text: delta } : {}
  }

  if (type === "reasoning" || type === "thinking") {
    const text = typeof parsed.delta === "string" ? parsed.delta : typeof parsed.text === "string" ? parsed.text : ""
    return text ? { reasoning: text } : {}
  }

  if (type === "result" || type === "message" || type === "assistant") {
    const usage =
      parsed.usage && typeof parsed.usage === "object" ? (parsed.usage as Record<string, unknown>) : undefined
    const text =
      typeof parsed.result === "string"
        ? parsed.result
        : typeof parsed.text === "string"
          ? parsed.text
          : typeof parsed.content === "string"
            ? parsed.content
            : undefined
    return {
      text: text && text.length > 0 ? text : undefined,
      inputTokens: usage && typeof usage.input_tokens === "number" ? usage.input_tokens : undefined,
      outputTokens: usage && typeof usage.output_tokens === "number" ? usage.output_tokens : undefined,
    }
  }

  return {}
}

/** Parses tab-separated `<id>\t<Display Name>` lines from `agy models`. */
export function parseAntigravityModelsOutput(stdout: string): DiscoveredModel[] {
  const models: DiscoveredModel[] = []
  for (const raw of stdout.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.toLowerCase().startsWith("fetching ")) continue
    const tab = line.indexOf("\t")
    if (tab === -1) continue
    const id = line.slice(0, tab).trim()
    const name = line.slice(tab + 1).trim()
    if (id && name) models.push({ id, name })
  }
  return models
}
