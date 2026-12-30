import { spawnSync } from "node:child_process"
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test"

import { GIT_HOOKS } from "~/src/modules/_core/constants/git-hooks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { checksZodSchemas } from "~/src/modules/_core/zod/checks"

import { gitHookProblems, verifyGitHooks } from "~/src/lib/git-hooks/verify-git-hooks"
import { systemExecutable } from "~/src/lib/programs/executables"
import { readJson } from "~/src/lib/programs/read-json"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"

const PRE_COMMIT = "pre-commit"
const PROJECT_HOOKS = ["post-checkout", PRE_COMMIT, "prepare-commit-msg"]
const EXECUTABLE_MODE = 0o755
const READ_ONLY_MODE = 0o644
const MAIN_CHECKOUT_DISPATCHER = "/home/developer/saasyland/.vite-hooks/_"

const { scripts } = readJson({ path: "package.json", schema: checksZodSchemas.packageManifest })

const createCheckout = ({ dispatcherHooks }: { dispatcherHooks: readonly string[] }): string => {
  const root = mkdtempSync(join(tmpdir(), "git-hooks-"))

  onTestFinished(() => {
    rmSync(root, { force: true, recursive: true })
  })
  mkdirSync(join(root, GIT_HOOKS.DISPATCHER_DIRECTORY), { recursive: true })

  for (const hook of PROJECT_HOOKS) {
    writeFileSync(join(root, GIT_HOOKS.DIRECTORY, hook), "")
  }

  for (const hook of dispatcherHooks) {
    writeFileSync(join(root, GIT_HOOKS.DISPATCHER_DIRECTORY, hook), "", { mode: EXECUTABLE_MODE })
  }

  return root
}

describe(gitHookProblems, () => {
  it("accepts a checkout whose dispatcher Git runs for every project hook", () => {
    expect(
      gitHookProblems({ hooksPath: GIT_HOOKS.DISPATCHER_DIRECTORY, root: createCheckout({ dispatcherHooks: PROJECT_HOOKS }) }),
    ).toStrictEqual([])
  })

  it("fails a worktree without its own dispatcher, which Git skips without a word", () => {
    expect(gitHookProblems({ hooksPath: GIT_HOOKS.DISPATCHER_DIRECTORY, root: createCheckout({ dispatcherHooks: [] }) })).toStrictEqual(
      PROJECT_HOOKS.map((hook) => `${GIT_HOOKS.DISPATCHER_DIRECTORY}/${hook} is missing or not executable, so Git skips the ${hook} hook`),
    )
  })

  it("fails a hooks path that points at another checkout's dispatcher, which made Vite+ skip every worktree", () => {
    expect(
      gitHookProblems({ hooksPath: MAIN_CHECKOUT_DISPATCHER, root: createCheckout({ dispatcherHooks: PROJECT_HOOKS }) }),
    ).toStrictEqual([`core.hooksPath is "${MAIN_CHECKOUT_DISPATCHER}" instead of "${GIT_HOOKS.DISPATCHER_DIRECTORY}"`])
  })

  it("fails a dispatcher hook that Git cannot execute", () => {
    const root = createCheckout({ dispatcherHooks: PROJECT_HOOKS })

    chmodSync(join(root, GIT_HOOKS.DISPATCHER_DIRECTORY, PRE_COMMIT), READ_ONLY_MODE)

    expect(gitHookProblems({ hooksPath: GIT_HOOKS.DISPATCHER_DIRECTORY, root })).toStrictEqual([
      `${GIT_HOOKS.DISPATCHER_DIRECTORY}/${PRE_COMMIT} is missing or not executable, so Git skips the ${PRE_COMMIT} hook`,
    ])
  })

  it("installs the dispatcher and verifies it before anything else when dependencies are installed", () => {
    expect(scripts["prepare"]).toMatch(/^vp config --no-agent && bun src\/lib\/git-hooks\/verify-git-hooks\.ts && /u)
  })

  it("installs the dispatcher of a new worktree before anything else the checkout hook does", () => {
    const [firstLine] = readFileSync(join(GIT_HOOKS.DIRECTORY, "post-checkout"), "utf8").split("\n")

    expect(firstLine).toBe(`[ -f ${GIT_HOOKS.DISPATCHER_DIRECTORY}/${PRE_COMMIT} ] || vp hooks enable`)
  })
})

const createRepository = ({ dispatcherHooks, hooksPath }: { dispatcherHooks: readonly string[]; hooksPath: string }): string => {
  const root = createCheckout({ dispatcherHooks })
  const git = systemExecutable({ name: PROGRAMS.SYSTEM.GIT })

  spawnSync(git, ["init", "--quiet"], { cwd: root })
  spawnSync(git, ["config", "--local", "core.hooksPath", hooksPath], { cwd: root })
  mkdirSync(join(root, "src"))

  return realpathSync(root)
}

describe(verifyGitHooks, () => {
  it("says nothing when Git runs every project hook of the checkout, from any folder in it", () => {
    const output = captureProgramOutput()

    verifyGitHooks(join(createRepository({ dispatcherHooks: PROJECT_HOOKS, hooksPath: GIT_HOOKS.DISPATCHER_DIRECTORY }), "src"))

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
        `   core.hooksPath is "${MAIN_CHECKOUT_DISPATCHER}" instead of "${GIT_HOOKS.DISPATCHER_DIRECTORY}"`,
        `   ${GIT_HOOKS.DISPATCHER_DIRECTORY}/post-checkout is missing or not executable, so Git skips the post-checkout hook`,
        `   ${GIT_HOOKS.DISPATCHER_DIRECTORY}/prepare-commit-msg is missing or not executable, so Git skips the prepare-commit-msg hook`,
        `   Run: git config --local core.hooksPath ${GIT_HOOKS.DISPATCHER_DIRECTORY} && bunx vp hooks enable\n\n`,
      ].join("\n"),
    )
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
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
