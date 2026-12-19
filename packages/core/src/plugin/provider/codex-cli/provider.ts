export * as CodexCLIProvider from "./provider.js"

import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect } from "effect"
import { Model } from "../../../model.js"
import { Provider } from "../../../provider.js"

export const ID = Provider.ID.codexCli
export const PACKAGE = "@opencode/codex-cli"

const DEFAULT_MODELS: ReadonlyArray<{ readonly id: string; readonly name: string; readonly contextWindow: number }> = [
  { id: "gpt-6.1-sol", name: "GPT-6.1 Sol (Codex CLI)", contextWindow: 272_000 },
  { id: "gpt-6.2-sol", name: "GPT-6.2 Sol (Codex CLI)", contextWindow: 272_000 },
  { id: "gpt-6-astra", name: "GPT-6 Astra (Codex CLI)", contextWindow: 272_000 },
  { id: "gpt-5.6-sol", name: "GPT-5.6 Sol (Codex CLI)", contextWindow: 272_000 },
  { id: "gpt-5.6-luna", name: "GPT-5.6 Luna (Codex CLI)", contextWindow: 272_000 },
]

export const register = Effect.fn("CodexCLIProvider.register")(function* (ctx: Context) {
  yield* ctx.provider.transform((editor) => {
    editor.add({
      info: {
        id: ID,
        name: "Codex CLI (ChatGPT)",
        activation: "auto",
        package: Provider.aisdk(PACKAGE),
      },
      models: DEFAULT_MODELS.map((item) => toModel(item.id, item.name, item.contextWindow)),
    })
  })
})

function toModel(id: string, name: string, contextWindow: number): Model.Info {
  return {
    id: Model.ID.make(id),
    providerID: ID,
    name,
    capabilities: {
      input: { text: true, image: false, audio: false, video: false, pdf: false },
      output: { text: true, reasoning: true, tool: false },
      temperature: false,
      attachments: false,
      interleaved: false,
    },
    limit: {
      context: contextWindow,
      output: 32_768,
    },
    cost: { input: 0, output: 0, cache: { read: 0, write: 0 } },
    release: "",
    status: "active",
  } as Model.Info
}
