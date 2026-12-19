export * as CodexCLILanguageModel from "./language-model.js"

import { spawn } from "node:child_process"
import type {
  LanguageModelV3,
  LanguageModelV3CallOptions,
  LanguageModelV3StreamPart,
  LanguageModelV3StreamResult,
} from "@ai-sdk/provider"
import { Provider } from "@opencode/schema/provider"
import { CliBridge } from "../cli-bridge/prompt.js"
import { parseCodexEventLine } from "../cli-bridge/parsers.js"

export { parseCodexEventLine } from "../cli-bridge/parsers.js"
export type { ParsedStreamEvent as ParsedLine } from "../cli-bridge/parsers.js"

export interface Options {
  readonly binaryPath?: string
  readonly codexHome?: string
}

export class Model implements LanguageModelV3 {
  readonly specificationVersion = "v3"
  readonly provider = Provider.ID.codexCli
  readonly supportedUrls = {}

  constructor(
    readonly modelId: string,
    readonly options: Options = {},
  ) {}

  async doGenerate(_options: LanguageModelV3CallOptions): Promise<never> {
    throw new Error("Codex CLI models only support streaming")
  }

  async doStream(options: LanguageModelV3CallOptions): Promise<LanguageModelV3StreamResult> {
    const binary = this.options.binaryPath || "codex"
    const promptText = CliBridge.flattenPrompt(options.prompt)
    const args = ["exec", "--json", "--skip-git-repo-check", "--model", this.modelId, "-"]
    const env: NodeJS.ProcessEnv = { ...process.env }
    if (this.options.codexHome) env.CODEX_HOME = this.options.codexHome

    let child: ReturnType<typeof spawn> | undefined
    const textID = `codex-${crypto.randomUUID()}`

    const stream = new ReadableStream<LanguageModelV3StreamPart>({
      start: (controller) => {
        controller.enqueue({ type: "stream-start", warnings: [] })
        controller.enqueue({ type: "text-start", id: textID })

        child = spawn(binary, args, { env, stdio: ["pipe", "pipe", "pipe"] })
        const proc = child
        let buffer = ""
        let stderr = ""
        let inputTokens = 0
        let outputTokens = 0
        let emittedText = false
        let failed: string | undefined

        const onAbort = () => proc.kill("SIGTERM")
        options.abortSignal?.addEventListener("abort", onAbort, { once: true })

        proc.stdout?.on("data", (chunk: Buffer) => {
          buffer += chunk.toString("utf8")
          let newline = buffer.indexOf("\n")
          while (newline !== -1) {
            const line = buffer.slice(0, newline)
            buffer = buffer.slice(newline + 1)
            const evt = parseCodexEventLine(line)
            if (evt.error) failed = evt.error
            if (evt.text) {
              if (emittedText) controller.enqueue({ type: "text-delta", id: textID, delta: "\n\n" })
              controller.enqueue({ type: "text-delta", id: textID, delta: evt.text })
              emittedText = true
            }
            if (evt.inputTokens !== undefined) inputTokens = evt.inputTokens
            if (evt.outputTokens !== undefined) outputTokens = evt.outputTokens
            newline = buffer.indexOf("\n")
          }
        })

        proc.stderr?.on("data", (chunk: Buffer) => {
          stderr += chunk.toString("utf8")
        })

        proc.on("error", (error) => {
          options.abortSignal?.removeEventListener("abort", onAbort)
          controller.error(error)
        })

        proc.on("close", (code) => {
          options.abortSignal?.removeEventListener("abort", onAbort)
          if (buffer.trim()) {
            const evt = parseCodexEventLine(buffer)
            if (evt.error) failed = evt.error
            if (evt.text) {
              if (emittedText) controller.enqueue({ type: "text-delta", id: textID, delta: "\n\n" })
              controller.enqueue({ type: "text-delta", id: textID, delta: evt.text })
            }
            if (evt.inputTokens !== undefined) inputTokens = evt.inputTokens
            if (evt.outputTokens !== undefined) outputTokens = evt.outputTokens
          }
          controller.enqueue({ type: "text-end", id: textID })
          if (failed || (code !== 0 && code !== null)) {
            const message = failed ?? (stderr.trim() || `codex exited with code ${code}`)
            controller.error(new Error(message))
            return
          }
          for (const part of CliBridge.textFinishParts(inputTokens, outputTokens)) controller.enqueue(part)
          controller.close()
        })

        proc.stdin?.end(promptText, "utf8")
      },
      cancel: () => {
        child?.kill("SIGTERM")
      },
    })

    return { stream }
  }
}
