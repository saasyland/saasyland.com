import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"

import { createContentDirectory, createTrackedDirectory } from "~/src/lib/testing/lib/content-directory"

const bunLock = (resolved: Readonly<Record<string, string>>): string =>
  `{\n  "lockfileVersion": 1,\n  "packages": {\n${Object.entries(resolved)
    .map(([name, entry]) => `    "${name}": ["${entry}", "", {}, "sha512-test"],`)
    .join("\n")}\n  },\n}\n`

export const createSkillsRepository = ({
  dependencies = {},
  devDependencies = {},
  files = {},
  recorded,
  resolved = {},
  skills = {},
  tracked = false,
}: {
  readonly dependencies?: Readonly<Record<string, string>>
  readonly devDependencies?: Readonly<Record<string, string>>
  readonly files?: Readonly<Record<string, string>>
  readonly recorded?: Readonly<Record<string, string>>
  readonly resolved?: Readonly<Record<string, string>>
  readonly skills?: Readonly<Record<string, Dependencies["lockedSkill"]>>
  readonly tracked?: boolean
}): string => {
  const create = tracked ? createTrackedDirectory : createContentDirectory

  return create({
    [DEPENDENCIES.FILE.BUN_LOCK]: bunLock(resolved),
    [DEPENDENCIES.FILE.PACKAGE_JSON]: { dependencies, devDependencies },
    [SKILLS.LOCK_FILE]: { skills, version: 2 },
    ...(recorded ? { [SKILLS.PACKAGES_FILE]: recorded } : {}),
    ...files,
  })
}
