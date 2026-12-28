import { describe, expect, it, vi } from "vite-plus/test"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Testing } from "~/src/modules/_core/types/testing"

import { publishRelease } from "~/src/lib/ci/publish-release"
import { systemExecutable } from "~/src/lib/programs/executables"
import { createGitRepository } from "~/src/lib/testing/lib/git-repository"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const GIT = systemExecutable({ name: PROGRAMS.SYSTEM.GIT })
const COMMIT = "0123456789abcdef0123456789abcdef01234567"
const RELEASED = "v2026.11.14"
const UPCOMING = "v2026.11.14.2"
const NOT_FOUND = 1
const VIEW = ["release", "view", UPCOMING]

const releaseRepository = (): Testing["gitRepository"] => {
  const repository = createGitRepository()

  repository.commit({ committedAt: "2026-11-14T09:00:00Z", subject: "✨ feat(courses): add courses (#10)" })
  repository.tag(RELEASED)
  repository.commit({ committedAt: "2026-11-14T10:00:00Z", subject: "🐛 fix(auth): keep the locale (#11)" })
  repository.commit({ committedAt: "2026-11-14T11:00:00Z", subject: "🚀 perf(worker): load less (#12)" })

  return repository
}

const useGh = ({ created = 0, viewed }: { created?: number; viewed: number }): Testing["scriptedExecutable"] => {
  const gh = createScriptedExecutable({
    answers: [
      { args: ["release", "view"], status: viewed },
      { args: ["release", "create"], readsInput: true, status: created },
    ],
    name: PROGRAMS.SYSTEM.GH,
  })

  vi.mocked(systemExecutable).mockImplementation(({ name }) => (name === PROGRAMS.SYSTEM.GH ? gh.path : GIT))

  return gh
}

describe(publishRelease, () => {
  it("creates the release of the tag on its commit, with the changelog entries it ships as notes", async () => {
    const gh = useGh({ viewed: NOT_FOUND })
    const repository = releaseRepository()

    for (const key of ["10", "11", "12"]) {
      repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/${key}.${I18N.DEFAULT_LOCALE}.mdx`, source: `- Change ${key}.\n` })
    }

    withScriptArguments([COMMIT, UPCOMING])
    await publishRelease(repository.path)

    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: PROGRAMS.SYSTEM.GH })
    expect(gh.calls()).toStrictEqual([VIEW, ["release", "create", UPCOMING, "--target", COMMIT, "--notes-file", "-"]])
    expect(gh.inputs()).toStrictEqual(["- Change 12. (#12)\n- Change 11. (#11)"])
  })

  it("leaves a tag that is already released alone", async () => {
    const output = captureProgramOutput()
    const gh = useGh({ viewed: 0 })

    withScriptArguments([COMMIT, UPCOMING])
    await publishRelease(releaseRepository().path)

    expect(gh.calls()).toStrictEqual([VIEW])
    expect(output.stdout()).toBe(`${UPCOMING} is already released.\n`)
  })

  it("fails when gh cannot create the release", async () => {
    useGh({ created: NOT_FOUND, viewed: NOT_FOUND })
    const repository = releaseRepository()

    repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/12.${I18N.DEFAULT_LOCALE}.mdx`, source: "- Change 12.\n" })
    withScriptArguments([COMMIT, UPCOMING])

    await expect(publishRelease(repository.path)).rejects.toThrow("Command failed")
  })

  it("refuses a tag that is not a release tag", async () => {
    withScriptArguments([COMMIT, "v2.0.0"])

    await expect(publishRelease(releaseRepository().path)).rejects.toThrow("Invalid string")
  })
})
