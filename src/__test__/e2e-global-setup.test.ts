import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdtempSync, realpathSync, rmSync } from "node:fs"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it, onTestFinished } from "vite-plus/test"
import * as zod from "zod"

import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"

import { foreignListeners } from "~/e2e/global-setup"

const LISTENER_SCRIPT = `require("node:net").createServer().listen(0, "${LOCAL_SERVER.HOST}", function () { console.log(this.address().port) })`

const listenHere = async (): Promise<string> => {
  const server = createServer()

  onTestFinished(() => {
    server.close()
  })
  server.listen(0, LOCAL_SERVER.HOST)
  await once(server, "listening")

  return String(zod.object({ port: zod.number() }).parse(server.address()).port)
}

const listenIn = async (directory: string): Promise<string> => {
  const listener = spawn(process.execPath, ["-e", LISTENER_SCRIPT], { cwd: directory })

  onTestFinished(() => {
    listener.kill()
  })

  const [chunk] = zod.array(zod.instanceof(Buffer)).parse(await once(listener.stdout, "data"))

  return String(chunk).trim()
}

describe("browser suite global setup", () => {
  it("accepts a server that runs in this worktree", async () => {
    expect(foreignListeners({ directory: process.cwd(), port: await listenHere() })).toStrictEqual([])
  })

  it("names the directory of a server another worktree started on the port", async () => {
    const directory = mkdtempSync(join(tmpdir(), "other-worktree-"))

    onTestFinished(() => {
      rmSync(directory, { force: true, recursive: true })
    })

    expect(foreignListeners({ directory: process.cwd(), port: await listenIn(directory) })).toStrictEqual([realpathSync(directory)])
  })
})
