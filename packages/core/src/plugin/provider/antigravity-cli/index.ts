import { define } from "@opencode/plugin/effect/plugin"
import { Effect, Option } from "effect"
import { Environment } from "../../../environment/index.js"
import type { PluginInternal } from "../../internal.js"
import { AntigravityCLIAISDK } from "./aisdk.js"
import { AntigravityCLIIntegration } from "./integration.js"
import { AntigravityCLIProvider } from "./provider.js"

export const ID = "opencode.provider.antigravity-cli"

export const AntigravityCLIPlugin = define({
  id: ID,
  effect: Effect.fn("AntigravityCLI.Plugin")(function* (ctx) {
    const environment = yield* Effect.serviceOption(Environment.Service)
    if (Option.isSome(environment) && !environment.value.local) return

    yield* AntigravityCLIProvider.register(ctx)
    yield* AntigravityCLIIntegration.register(ctx)
    yield* AntigravityCLIAISDK.register(ctx)
  }),
} satisfies PluginInternal.InternalPlugin)
