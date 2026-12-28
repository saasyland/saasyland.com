import type * as zod from "zod"

import type { dependenciesZodSchemas } from "~/src/modules/_core/zod/dependencies"

export interface Dependencies {
  actionRelease: {
    readonly commit: string
    readonly version: string
  }
  dependency: {
    readonly name: string
    readonly package: string
    readonly spec: string
    readonly version: string
  }
  latestRelease: (repository: string) => Dependencies["actionRelease"]
  latestVersion: (name: string) => Promise<string>
  lockedSkill: zod.infer<typeof dependenciesZodSchemas.lockedSkill>
  outdatedDependency: Dependencies["dependency"] & {
    readonly latest: string
  }
  packageVersions: Readonly<Record<string, string>>
  skillsLock: Readonly<Record<string, Dependencies["lockedSkill"]>>
}
