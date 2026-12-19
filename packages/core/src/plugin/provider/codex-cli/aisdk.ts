export * as CodexCLIAISDK from "./aisdk.js"

import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect } from "effect"
import { CliBridge } from "../cli-bridge/prompt.js"
import { CodexCLILanguageModel } from "./language-model.js"
import { CodexCLIProvider } from "./provider.js"

export const register = Effect.fn("CodexCLIAISDK.register")(function* (ctx: Context) {
  yield* ctx.aisdk.hook(
    "sdk",
    (evt) =>
      Effect.sync(() => {
        if (evt.package !== CodexCLIProvider.PACKAGE) return
        const binaryPath = CliBridge.extractOptionString(evt.options, "binaryPath")
        const codexHome =
          CliBridge.extractOptionString(evt.options, "codexHome") ??
          CliBridge.extractOptionString(evt.options, "configDir")
        evt.sdk = {
          languageModel: (modelID: string) => new CodexCLILanguageModel.Model(modelID, { binaryPath, codexHome }),
        }
      }),
    { providerID: CodexCLIProvider.ID },
  )
})
