import { compile } from "@tailwindcss/node"
import { noop } from "@tanstack/react-query"
import { readFile } from "node:fs/promises"
import { dirname, resolve } from "node:path"

type Stylesheet = Awaited<ReturnType<typeof compile>>

export const compileStylesheet = async (path: string): Promise<Stylesheet> => {
  const css = await readFile(path, "utf8")

  return compile(css, { base: resolve(dirname(path)), onDependency: noop })
}
