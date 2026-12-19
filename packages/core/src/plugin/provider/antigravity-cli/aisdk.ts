export * as AntigravityCLIAISDK from "./aisdk.js"

import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect } from "effect"
import { CliBridge } from "../cli-bridge/prompt.js"
import { AntigravityCLILanguageModel } from "./language-model.js"
import { AntigravityCLIProvider } from "./provider.js"

export const register = Effect.fn("AntigravityCLIAISDK.register")(function* (ctx: Context) {
  yield* ctx.aisdk.hook(
    "sdk",
    (evt) =>
      Effect.sync(() => {
        if (evt.package !== AntigravityCLIProvider.PACKAGE) return
        const binaryPath = CliBridge.extractOptionString(evt.options, "binaryPath")
        const configDir = CliBridge.extractOptionString(evt.options, "configDir")
        const effort = CliBridge.extractOptionString(evt.options, "effort")
        evt.sdk = {
          languageModel: (modelID: string) =>
            new AntigravityCLILanguageModel.Model(modelID, { binaryPath, configDir, effort }),
        }
      }),
    { providerID: AntigravityCLIProvider.ID },
  )
})
