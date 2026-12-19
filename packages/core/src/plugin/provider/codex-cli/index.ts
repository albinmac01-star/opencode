import { define } from "@opencode/plugin/effect/plugin"
import { Effect, Option } from "effect"
import { Environment } from "../../../environment/index.js"
import type { PluginInternal } from "../../internal.js"
import { CodexCLIAISDK } from "./aisdk.js"
import { CodexCLIIntegration } from "./integration.js"
import { CodexCLIProvider } from "./provider.js"

export const ID = "opencode.provider.codex-cli"

export const CodexCLIPlugin = define({
  id: ID,
  effect: Effect.fn("CodexCLI.Plugin")(function* (ctx) {
    const environment = yield* Effect.serviceOption(Environment.Service)
    if (Option.isSome(environment) && !environment.value.local) return

    yield* CodexCLIProvider.register(ctx)
    yield* CodexCLIIntegration.register(ctx)
    yield* CodexCLIAISDK.register(ctx)
  }),
} satisfies PluginInternal.InternalPlugin)
