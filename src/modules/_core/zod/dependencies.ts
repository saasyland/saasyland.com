import * as zod from "zod"

const lockedPackage = zod.tuple([zod.string()], zod.unknown())

const bunLock = zod.object({ packages: zod.record(zod.string(), lockedPackage) })

const lockedSkill = zod.object({
  commit: zod.string().optional(),
  computedHash: zod.string(),
  skillPath: zod.string(),
  source: zod.string(),
})

const specs = zod.record(zod.string(), zod.string()).default({})

const manifest = zod.object({ dependencies: specs, devDependencies: specs, scripts: specs })

const packageNames = zod.array(zod.string())

const packument = zod.object({
  "dist-tags": zod.object({ latest: zod.string() }),
  time: zod.record(zod.string(), zod.string()),
})

const recordedVersions = zod.record(zod.string(), zod.string())

const referenceLine = zod.object({
  action: zod.string(),
  prefix: zod.string(),
  ref: zod.string(),
  repository: zod.string(),
  tag: zod.string().optional(),
})

const releaseAge = zod.object({ seconds: zod.coerce.number().int().positive() })

const remoteTag = zod.object({ commit: zod.string(), name: zod.string() })

const scriptTool = zod.object({ name: zod.string(), version: zod.string() })

const semver = zod.object({
  major: zod.coerce.number(),
  minor: zod.coerce.number(),
  patch: zod.coerce.number(),
  prerelease: zod.string().optional(),
})

const skillName = zod.object({ name: zod.string() })

const skillNames = zod.object({ names: zod.string() })

const skillsLock = zod.object({ skills: zod.record(zod.string(), lockedSkill) })

export const dependenciesZodSchemas = {
  bunLock,
  lockedSkill,
  manifest,
  packageNames,
  packument,
  recordedVersions,
  referenceLine,
  releaseAge,
  remoteTag,
  scriptTool,
  semver,
  skillName,
  skillNames,
  skillsLock,
}
