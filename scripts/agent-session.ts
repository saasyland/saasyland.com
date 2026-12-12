import { LOCAL_SERVER, TEST_SERVER_PORTS } from "../src/data/local-server.ts"
import { runCommand } from "./run-command.ts"

export type IsListening = (port: number) => boolean

const TEST_PORTS = Array.from(
  { length: TEST_SERVER_PORTS.LAST - TEST_SERVER_PORTS.FIRST + 1 },
  (_, offset) => TEST_SERVER_PORTS.FIRST + offset,
)

export const sessionNotes = ({ branch, isListening }: { branch: string; isListening: IsListening }): string[] => {
  const port = TEST_PORTS.find((candidate) => !isListening(candidate))
  const where = `Branch ${branch}.`

  if (port === undefined) {
    return [
      where,
      `Every test port from ${String(TEST_SERVER_PORTS.FIRST)} to ${String(TEST_SERVER_PORTS.LAST)} is taken by another worktree's server; wait for one instead of stopping it.`,
    ]
  }

  return [
    where,
    `Port ${String(port)} is free for this worktree's browser specs: PLAYWRIGHT_BASE_URL=http://${LOCAL_SERVER.HOST}:${String(port)} bunx playwright test e2e/specs/<spec>.spec.ts --project=chromium`,
  ]
}

if (import.meta.main) {
  const branch = runCommand("git", ["branch", "--show-current"], { capture: true }).stdout.trim()
  const notes = sessionNotes({
    branch,
    isListening: (port) => runCommand("lsof", ["-nP", `-iTCP:${String(port)}`, "-sTCP:LISTEN"], { capture: true }).stdout.trim() !== "",
  })

  console.log(notes.join("\n"))
}
