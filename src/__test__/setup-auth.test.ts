import { spawn } from "node:child_process"
import { once } from "node:events"
import { existsSync, readFileSync, statSync } from "node:fs"
import { join, resolve } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { oauthCallbackPath } from "~/src/integrations/better-auth/auth.oauth"

import { DEPLOY_SECRETS } from "~/src/modules/_core/constants/deploy-secrets"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Programs } from "~/src/modules/_core/types/programs"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { packageManagerExecutable, runCommand } from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { getLocally } from "~/src/lib/testing/lib/local-http-server"

const SCRIPT = resolve("scripts/setup-auth.ts")

const CLIENT_FILE = "client.json"
const GITHUB_FILE = "github.js"
const DEVELOPMENT_FILE = `.env.${ENVIRONMENT.NAME.DEVELOPMENT}`
const PREVIEW_FILE = `.env.${ENVIRONMENT.NAME.PREVIEW}`

const CLIENT_ID = "123456789012-abcdefghijklmnopqrstuvwxyz012345.apps.googleusercontent.com"
const CLIENT_SECRET = "google-client-secret"
const CALLBACK_URL = `${ENVIRONMENT.SITE_ORIGINS[ENVIRONMENT.NAME.DEVELOPMENT]}${oauthCallbackPath(AUTH.PROVIDER.GOOGLE)}`

const FILES = {
  ".env.example": "AUTH_SECRET=\nAUTH_GITHUB_CLIENT_ID=\nAUTH_GITHUB_CLIENT_SECRET=\nAUTH_GOOGLE_CLIENT_ID=\nAUTH_GOOGLE_CLIENT_SECRET=\n",
  [CLIENT_FILE]: JSON.stringify({ web: { client_id: CLIENT_ID, client_secret: CLIENT_SECRET, redirect_uris: [CALLBACK_URL] } }),
  [GITHUB_FILE]: `globalThis.fetch = async (url) =>
  Response.json({ client_id: "Iv23liAbCdEfGhIjKlMn", client_secret: "secret-of-" + url.split("/").at(-2) })
`,
}

const OCTAL = 8

const permissionsOf = (path: string): string => statSync(path).mode.toString(OCTAL)

const setUpAuth = ({ args, directory }: { readonly args: readonly string[]; readonly directory: string }): Programs["commandResult"] =>
  runCommand({ args: [SCRIPT, ...args], capture: true, command: packageManagerExecutable(), cwd: directory })

describe("auth:setup google", () => {
  it("creates the environment's file from the example, for its owner only, and prints no secret", () => {
    const directory = createContentDirectory(FILES)

    const { status, stdout } = setUpAuth({ args: [ENVIRONMENT.NAME.DEVELOPMENT, AUTH.PROVIDER.GOOGLE, CLIENT_FILE], directory })

    expect(status).toBe(PROGRAMS.EXIT_CODE.SUCCESS)
    expect(stdout).not.toContain(CLIENT_SECRET)
    expect(permissionsOf(join(directory, DEVELOPMENT_FILE))).toMatch(new RegExp(`${DEPLOY_SECRETS.FILE_MODE.toString(OCTAL)}$`, "u"))
    expect(readFileSync(join(directory, DEVELOPMENT_FILE), "utf8")).toBe(
      `AUTH_SECRET=\nAUTH_GITHUB_CLIENT_ID=\nAUTH_GITHUB_CLIENT_SECRET=\nAUTH_GOOGLE_CLIENT_ID=${CLIENT_ID}\nAUTH_GOOGLE_CLIENT_SECRET=${CLIENT_SECRET}\n`,
    )
  })

  it("replaces only the two keys in a file that exists", () => {
    const directory = createContentDirectory({
      ...FILES,
      [DEVELOPMENT_FILE]: "# mine\nAUTH_SECRET=kept\nAUTH_GOOGLE_CLIENT_ID=old\nAUTH_GOOGLE_CLIENT_SECRET=old\nOTHER=kept\n",
    })

    setUpAuth({ args: [ENVIRONMENT.NAME.DEVELOPMENT, AUTH.PROVIDER.GOOGLE, CLIENT_FILE], directory })

    expect(readFileSync(join(directory, DEVELOPMENT_FILE), "utf8")).toBe(
      `# mine\nAUTH_SECRET=kept\nAUTH_GOOGLE_CLIENT_ID=${CLIENT_ID}\nAUTH_GOOGLE_CLIENT_SECRET=${CLIENT_SECRET}\nOTHER=kept\n`,
    )
  })

  it("prints the callback URL to register when no client file is named", () => {
    const directory = createContentDirectory(FILES)

    const { status, stdout } = setUpAuth({ args: [ENVIRONMENT.NAME.DEVELOPMENT, AUTH.PROVIDER.GOOGLE], directory })

    expect(status).toBe(PROGRAMS.EXIT_CODE.SUCCESS)
    expect(stdout).toContain(CALLBACK_URL)
    expect(existsSync(join(directory, DEVELOPMENT_FILE))).toBe(false)
  })

  it.each([
    ["a client that returns to another environment", [ENVIRONMENT.NAME.PREVIEW, AUTH.PROVIDER.GOOGLE, CLIENT_FILE]],
    ["an environment without a file of its own", [ENVIRONMENT.NAME.TEST, AUTH.PROVIDER.GOOGLE, CLIENT_FILE]],
    ["a provider it does not know", [ENVIRONMENT.NAME.PREVIEW, AUTH.PROVIDER.CREDENTIAL, CLIENT_FILE]],
  ])("refuses %s and writes nothing", (_kind, args) => {
    const directory = createContentDirectory(FILES)

    expect(setUpAuth({ args, directory }).status).toBe(PROGRAMS.EXIT_CODE.FAILURE)
    expect(existsSync(join(directory, PREVIEW_FILE))).toBe(false)
    expect(existsSync(join(directory, `.env.${ENVIRONMENT.NAME.TEST}`))).toBe(false)
  })
})

describe("auth:setup github", () => {
  it("saves the keys GitHub gives for the code that returns with this run's state, and answers any other with the form", async () => {
    const directory = createContentDirectory(FILES)
    const command = spawn(
      packageManagerExecutable(),
      ["--preload", `./${GITHUB_FILE}`, SCRIPT, ENVIRONMENT.NAME.PREVIEW, AUTH.PROVIDER.GITHUB],
      {
        cwd: directory,
      },
    )
    const closed = once(command, "close")

    const [greeting] = testingZodSchemas.chunk.parse(await once(command.stdout, "data"))
    const port = testingZodSchemas.port.parse(/:(?<port>\d+)\//u.exec(greeting.toString())?.groups?.["port"])

    const form = await getLocally({ path: "/", port })
    const state = testingZodSchemas.text.parse(/state=(?<state>[\w-]+)/u.exec(form.body)?.groups?.["state"])

    await expect(getLocally({ path: "/?code=forged&state=other", port })).resolves.toStrictEqual(form)
    expect(existsSync(join(directory, PREVIEW_FILE))).toBe(false)

    await getLocally({ path: `/?code=a1b2&state=${state}`, port })

    await expect(closed).resolves.toStrictEqual([PROGRAMS.EXIT_CODE.SUCCESS, null])
    expect(readFileSync(join(directory, PREVIEW_FILE), "utf8")).toContain(
      "AUTH_GITHUB_CLIENT_ID=Iv23liAbCdEfGhIjKlMn\nAUTH_GITHUB_CLIENT_SECRET=secret-of-a1b2\n",
    )
  })
})
