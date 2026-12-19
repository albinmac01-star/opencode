export * as AntigravityCLIProvider from "./provider.js"

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect } from "effect"
import { Model } from "../../../model.js"
import { Provider } from "../../../provider.js"
import {
  parseAntigravityModelsOutput as parseModelsOutput,
  type DiscoveredModel,
} from "../cli-bridge/parsers.js"

export { parseModelsOutput }
export type { DiscoveredModel }

const execFileAsync = promisify(execFile)

export const ID = Provider.ID.antigravityCli
export const PACKAGE = "@opencode/antigravity-cli"

const FALLBACK_MODELS: ReadonlyArray<DiscoveredModel> = [
  { id: "gemini-helium-medium", name: "Gemini Helium (Medium)" },
  { id: "gemini-helium-high", name: "Gemini Helium (High)" },
  { id: "gemini-4-hydrogen-medium", name: "Gemini Hydrogen (Medium)" },
  { id: "gemini-4-hydrogen-high", name: "Gemini Hydrogen (High)" },
]

export async function discoverModels(binary = "agy"): Promise<ReadonlyArray<DiscoveredModel>> {
  try {
    const { stdout } = await execFileAsync(binary, ["models"], { timeout: 10_000 })
    const parsed = parseModelsOutput(stdout)
    return parsed.length > 0 ? parsed : FALLBACK_MODELS
  } catch {
    return FALLBACK_MODELS
  }
}

export const register = Effect.fn("AntigravityCLIProvider.register")(function* (ctx: Context) {
  const current: { models: ReadonlyArray<DiscoveredModel> } = { models: FALLBACK_MODELS }

  yield* ctx.provider.transform((editor) => {
    editor.add({
      info: {
        id: ID,
        name: "Antigravity CLI (Google)",
        activation: "auto",
        package: Provider.aisdk(PACKAGE),
      },
      models: current.models.map((item) => toModel(item.id, item.name)),
    })
  })

  yield* Effect.gen(function* () {
    const discovered = yield* Effect.promise(() => discoverModels())
    if (JSON.stringify(discovered) === JSON.stringify(current.models)) return
    current.models = discovered
    yield* ctx.provider.reload()
  }).pipe(Effect.forkScoped)
})

function toModel(id: string, name: string): Model.Info {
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
      context: 200_000,
      output: 32_768,
    },
    cost: { input: 0, output: 0, cache: { read: 0, write: 0 } },
    release: "",
    status: "active",
  } as Model.Info
}
