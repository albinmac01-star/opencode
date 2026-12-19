export * as AntigravityCLIIntegration from "./integration.js"

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect } from "effect"
import type { IntegrationConnection } from "../../../integration/connection.js"
import { ProviderRefresh } from "../refresh.js"
import { AntigravityCLIProvider } from "./provider.js"

const execFileAsync = promisify(execFile)

export const LOGIN_METHOD_ID = "antigravity-login"
export const EXTERNAL_METHOD_ID = "antigravity-external"

export async function probeStatus(binary = "agy"): Promise<IntegrationConnection.Status | undefined> {
  try {
    await execFileAsync(binary, ["models"], { timeout: 10_000 })
    return undefined
  } catch (error) {
    const err = error as NodeJS.ErrnoException & { stderr?: string; stdout?: string }
    if (err.code === "ENOENT") {
      return {
        status: "needs_auth",
        message: "Antigravity CLI (`agy`) is not installed or not on PATH.",
      }
    }
    const output = `${err.stdout ?? ""}\n${err.stderr ?? ""}`.trim()
    return {
      status: "needs_auth",
      message: output || "Antigravity CLI is not signed in. Run `agy login`.",
    }
  }
}

export const register = Effect.fn("AntigravityCLIIntegration.register")(function* (ctx: Context) {
  yield* ctx.integration.transform((editor) => {
    editor.update(AntigravityCLIProvider.ID, (integration) => {
      integration.name = "Antigravity CLI (Google)"
    })
    editor.method.update({
      integrationID: AntigravityCLIProvider.ID,
      method: {
        id: LOGIN_METHOD_ID,
        type: "command",
        label: "Sign in with Google (Antigravity CLI)",
        command: ["agy", "login"],
      },
    })
    editor.method.update({
      integrationID: AntigravityCLIProvider.ID,
      method: {
        id: EXTERNAL_METHOD_ID,
        type: "external",
        label: "Use existing Antigravity CLI login",
      },
    })
  })

  const check = Effect.gen(function* () {
    const connection = yield* ctx.integration.connection.active(AntigravityCLIProvider.ID)
    if (!connection) return
    const status = yield* Effect.promise(() => probeStatus())
    yield* ctx.integration.connection.status({
      integrationID: AntigravityCLIProvider.ID,
      connection,
      status,
    })
  })

  yield* check.pipe(Effect.forkScoped)
  yield* ProviderRefresh.onSwitch(AntigravityCLIProvider.ID, check)
})
