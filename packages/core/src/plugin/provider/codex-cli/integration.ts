export * as CodexCLIIntegration from "./integration.js"

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect } from "effect"
import type { IntegrationConnection } from "../../../integration/connection.js"
import { ProviderRefresh } from "../refresh.js"
import { CodexCLIProvider } from "./provider.js"

const execFileAsync = promisify(execFile)

export const DEVICE_AUTH_METHOD_ID = "codex-device-auth"
export const EXTERNAL_METHOD_ID = "codex-external"

export async function probeStatus(binary = "codex", codexHome?: string): Promise<IntegrationConnection.Status | undefined> {
  const env: NodeJS.ProcessEnv = { ...process.env }
  if (codexHome) env.CODEX_HOME = codexHome
  try {
    const { stdout, stderr } = await execFileAsync(binary, ["login", "status"], { env, timeout: 8_000 })
    const combined = `${stdout}\n${stderr}`.trim()
    if (/logged in/i.test(combined)) return undefined
    return {
      status: "needs_auth",
      message: combined || "Codex CLI is not signed in. Run `codex login --device-auth`.",
    }
  } catch (error) {
    const err = error as NodeJS.ErrnoException & { stderr?: string; stdout?: string }
    if (err.code === "ENOENT") {
      return {
        status: "needs_auth",
        message: "Codex CLI is not installed. Install `@openai/codex` and sign in with ChatGPT.",
        url: "https://github.com/openai/codex",
      }
    }
    const output = `${err.stdout ?? ""}\n${err.stderr ?? ""}`.trim()
    return {
      status: "needs_auth",
      message: output || "Codex CLI is not signed in. Run `codex login --device-auth`.",
    }
  }
}

export const register = Effect.fn("CodexCLIIntegration.register")(function* (ctx: Context) {
  yield* ctx.integration.transform((editor) => {
    editor.update(CodexCLIProvider.ID, (integration) => {
      integration.name = "Codex CLI (ChatGPT)"
    })
    editor.method.update({
      integrationID: CodexCLIProvider.ID,
      method: {
        id: DEVICE_AUTH_METHOD_ID,
        type: "command",
        label: "Sign in with ChatGPT (device code)",
        command: ["codex", "login", "--device-auth"],
      },
    })
    editor.method.update({
      integrationID: CodexCLIProvider.ID,
      method: {
        id: EXTERNAL_METHOD_ID,
        type: "external",
        label: "Use existing Codex CLI login",
      },
    })
  })

  const check = Effect.gen(function* () {
    const connection = yield* ctx.integration.connection.active(CodexCLIProvider.ID)
    if (!connection) return
    const status = yield* Effect.promise(() => probeStatus())
    yield* ctx.integration.connection.status({
      integrationID: CodexCLIProvider.ID,
      connection,
      status,
    })
  })

  yield* check.pipe(Effect.forkScoped)
  yield* ProviderRefresh.onSwitch(CodexCLIProvider.ID, check)
})
