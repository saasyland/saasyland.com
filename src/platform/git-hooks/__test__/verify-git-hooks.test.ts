import { spawnSync } from "node:child_process"
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test"
import * as zod from "zod"

import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { DISPATCHER_DIRECTORY, HOOKS_DIRECTORY, gitHookProblems, verifyGitHooks } from "~/src/platform/git-hooks/verify-git-hooks"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"

const PRE_COMMIT = "pre-commit"
const PROJECT_HOOKS = ["post-checkout", PRE_COMMIT, "prepare-commit-msg"]
const EXECUTABLE_MODE = 0o755
const READ_ONLY_MODE = 0o644
const MAIN_CHECKOUT_DISPATCHER = "/home/developer/saasyland/.vite-hooks/_"

const { scripts } = zod.object({ scripts: zod.record(zod.string(), zod.string()) }).parse(JSON.parse(readFileSync("package.json", "utf8")))

const createCheckout = ({ dispatcherHooks }: { dispatcherHooks: readonly string[] }): string => {
  const root = mkdtempSync(join(tmpdir(), "git-hooks-"))

  onTestFinished(() => {
    rmSync(root, { force: true, recursive: true })
  })
  mkdirSync(join(root, DISPATCHER_DIRECTORY), { recursive: true })

  for (const hook of PROJECT_HOOKS) {
    writeFileSync(join(root, HOOKS_DIRECTORY, hook), "")
  }

  for (const hook of dispatcherHooks) {
    writeFileSync(join(root, DISPATCHER_DIRECTORY, hook), "", { mode: EXECUTABLE_MODE })
  }

  return root
}

describe("verify-git-hooks", () => {
  it("accepts a checkout whose dispatcher Git runs for every project hook", () => {
    expect(gitHookProblems({ hooksPath: DISPATCHER_DIRECTORY, root: createCheckout({ dispatcherHooks: PROJECT_HOOKS }) })).toStrictEqual([])
  })

  it("fails a worktree without its own dispatcher, which Git skips without a word", () => {
    expect(gitHookProblems({ hooksPath: DISPATCHER_DIRECTORY, root: createCheckout({ dispatcherHooks: [] }) })).toStrictEqual(
      PROJECT_HOOKS.map((hook) => `${DISPATCHER_DIRECTORY}/${hook} is missing or not executable, so Git skips the ${hook} hook`),
    )
  })

  it("fails a hooks path that points at another checkout's dispatcher, which made Vite+ skip every worktree", () => {
    expect(
      gitHookProblems({ hooksPath: MAIN_CHECKOUT_DISPATCHER, root: createCheckout({ dispatcherHooks: PROJECT_HOOKS }) }),
    ).toStrictEqual([`core.hooksPath is "${MAIN_CHECKOUT_DISPATCHER}" instead of "${DISPATCHER_DIRECTORY}"`])
  })

  it("fails a dispatcher hook that Git cannot execute", () => {
    const root = createCheckout({ dispatcherHooks: PROJECT_HOOKS })

    chmodSync(join(root, DISPATCHER_DIRECTORY, PRE_COMMIT), READ_ONLY_MODE)

    expect(gitHookProblems({ hooksPath: DISPATCHER_DIRECTORY, root })).toStrictEqual([
      `${DISPATCHER_DIRECTORY}/${PRE_COMMIT} is missing or not executable, so Git skips the ${PRE_COMMIT} hook`,
    ])
  })

  it("installs the dispatcher and verifies it before anything else when dependencies are installed", () => {
    expect(scripts["prepare"]).toMatch(/^vp config --no-agent && bun src\/platform\/git-hooks\/verify-git-hooks\.ts && /u)
  })

  it("installs the dispatcher of a new worktree before anything else the checkout hook does", () => {
    const [firstLine] = readFileSync(join(HOOKS_DIRECTORY, "post-checkout"), "utf8").split("\n")

    expect(firstLine).toBe(`[ -f ${DISPATCHER_DIRECTORY}/${PRE_COMMIT} ] || vp hooks enable`)
  })
})

const createRepository = ({ dispatcherHooks, hooksPath }: { dispatcherHooks: readonly string[]; hooksPath: string }): string => {
  const root = createCheckout({ dispatcherHooks })
  const git = systemExecutable({ name: SYSTEM_EXECUTABLE.GIT })

  spawnSync(git, ["init", "--quiet"], { cwd: root })
  spawnSync(git, ["config", "--local", "core.hooksPath", hooksPath], { cwd: root })
  mkdirSync(join(root, "src"))

  return realpathSync(root)
}

describe("verifyGitHooks", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("says nothing when Git runs every project hook of the checkout, from any folder in it", () => {
    const output = captureProgramOutput()

    verifyGitHooks(join(createRepository({ dispatcherHooks: PROJECT_HOOKS, hooksPath: DISPATCHER_DIRECTORY }), "src"))

    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("names the checkout, each problem and the command that repairs them, and fails", () => {
    const output = captureProgramOutput()
    const root = createRepository({ dispatcherHooks: [PRE_COMMIT], hooksPath: MAIN_CHECKOUT_DISPATCHER })

    verifyGitHooks(root)

    expect(output.stderr()).toBe(
      [
        `\n❌  Git does not run the commit hooks of ${root}:`,
        `   core.hooksPath is "${MAIN_CHECKOUT_DISPATCHER}" instead of "${DISPATCHER_DIRECTORY}"`,
        `   ${DISPATCHER_DIRECTORY}/post-checkout is missing or not executable, so Git skips the post-checkout hook`,
        `   ${DISPATCHER_DIRECTORY}/prepare-commit-msg is missing or not executable, so Git skips the prepare-commit-msg hook`,
        `   Run: git config --local core.hooksPath ${DISPATCHER_DIRECTORY} && bunx vp hooks enable\n\n`,
      ].join("\n"),
    )
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
  })

  it("checks nothing outside a Git checkout, where installing dependencies has no hooks to run", () => {
    const output = captureProgramOutput()
    const folder = createCheckout({ dispatcherHooks: [] })
    vi.stubEnv("GIT_CEILING_DIRECTORIES", dirname(realpathSync(folder)))

    verifyGitHooks(folder)

    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })
})
