import { Console } from "node:console"
import process from "node:process"
import { onTestFinished, vi } from "vite-plus/test"

const collect =
  (chunks: string[]) =>
  (chunk: Uint8Array | string): boolean => {
    chunks.push(typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8"))

    return true
  }

export const captureProgramOutput = () => {
  const stdout: string[] = []
  const stderr: string[] = []
  const { exitCode } = process
  const spies = [
    vi.spyOn(process.stdout, "write").mockImplementation(collect(stdout)),
    vi.spyOn(process.stderr, "write").mockImplementation(collect(stderr)),
  ]
  vi.stubGlobal("console", new Console({ colorMode: false, stderr: process.stderr, stdout: process.stdout }))

  onTestFinished(() => {
    for (const spy of spies) {
      spy.mockRestore()
    }

    process.exitCode = exitCode
  })

  return { exitCode: () => process.exitCode, stderr: () => stderr.join(""), stdout: () => stdout.join("") }
}

export const withScriptArguments = (args: readonly string[]): void => {
  const { argv } = process

  onTestFinished(() => {
    process.argv = argv
  })
  process.argv = [process.execPath, "program.ts", ...args]
}
