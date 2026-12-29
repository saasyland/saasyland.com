import { ChildProcess, spawn } from "node:child_process"
import { mkdirSync, realpathSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { createServer } from "vite-plus"
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"

import { devSiteIcons } from "~/src/lib/build/dev-site-icons.vite"
import { packageManagerExecutable } from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { listenLocally } from "~/src/lib/testing/lib/local-http-server"

import { ROUTES } from "~/src/routes"

vi.mock(import("node:child_process"), { spy: true })

const ICONS = ".source/site-icons"
const SCRIPT = "src/lib/build/write-site-icons.ts"
const FAVICON = "favicon.ico"
const MANIFEST = "site.webmanifest"
const ICON_BYTES = "icon"

const serve = async () => {
  const root = createContentDirectory({ "index.html": "<p></p>" })
  const script = new ChildProcess()
  vi.mocked(spawn).mockReturnValueOnce(script)
  const vite = await createServer({
    appType: "custom",
    configFile: false,
    logLevel: "silent",
    plugins: [devSiteIcons()],
    root,
    server: { ws: false },
  })
  onTestFinished(() => vite.close())
  const request = await listenLocally(vite.middlewares)
  const icons = join(realpathSync(root), ICONS)

  return {
    finish: () => script.emit("close", 0),
    icons,
    request,

    write: (name: string) => {
      mkdirSync(icons, { recursive: true })
      writeFileSync(join(icons, name), ICON_BYTES)
    },
  }
}

describe("the dev server's site icons", () => {
  it("are written by the icon script into .source/site-icons when the dev server starts", async () => {
    const { icons } = await serve()

    expect(spawn).toHaveBeenLastCalledWith(packageManagerExecutable(), [SCRIPT, icons], expect.objectContaining({ stdio: "inherit" }))
  })

  it("are served with their content type once the script has written them, even to a request that came first", async () => {
    const { finish, request, write } = await serve()
    const early = request(`/${FAVICON}`)

    write(FAVICON)
    write(MANIFEST)
    finish()
    const favicon = await early
    const manifest = await request(`/${MANIFEST}`)

    expect(favicon).toStrictEqual({ body: ICON_BYTES, status: HTTP.STATUS.OK, type: HTTP.CONTENT_TYPE.ICO })
    expect(manifest).toMatchObject({ status: HTTP.STATUS.OK, type: HTTP.CONTENT_TYPE.WEB_MANIFEST })
  })

  it("leave other requests, and icons the script did not write, to the rest of the dev server", async () => {
    const { finish, request } = await serve()
    finish()

    await expect(request("/apple-touch-icon.png")).resolves.toMatchObject({ status: HTTP.STATUS.NOT_FOUND })
    await expect(request(ROUTES.ROBOTS_TXT)).resolves.toMatchObject({ status: HTTP.STATUS.NOT_FOUND })
  })

  it("pass a file they cannot read to the dev server's error handler", async () => {
    const { finish, icons, request } = await serve()
    mkdirSync(join(icons, "icon.svg"), { recursive: true })
    finish()

    await expect(request("/icon.svg")).resolves.toMatchObject({ status: HTTP.STATUS.INTERNAL_SERVER_ERROR })
  })
})
