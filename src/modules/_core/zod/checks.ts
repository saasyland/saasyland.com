import * as zod from "zod"

import { OPTIONAL_FEATURE } from "~/src/modules/_core/constants/optional-feature"

const yamlChildren = zod.union([
  zod.array(zod.unknown()),
  zod.record(zod.string(), zod.unknown()).transform((token) => Object.values(token)),
])

const yamlComment = zod.object({ offset: zod.number(), source: zod.string(), type: zod.literal("comment") })

const checkOwnSkillsSkillFrontmatter = zod.object({
  description: zod.string().default(""),
  "disable-model-invocation": zod.boolean().default(false),
  name: zod.string().default(""),
})

const checkSkillsSkillFrontmatter = zod.object({
  description: zod.string().min(1),
  "disable-model-invocation": zod.boolean().default(false),
})

const code = zod.object({ code: zod.string() })

const dates = zod.object({ date: zod.string().optional(), updated: zod.string().optional() })

const frontmatter = zod.record(zod.string(), zod.unknown())

const linkGroups = zod.object({ href: zod.string() })

const messageTree = zod.record(zod.string(), zod.unknown())

const meta = zod.object({ pages: zod.array(zod.string()).default([]) })

const name = zod.object({ name: zod.string() })

const packageManifest = zod.object({ scripts: zod.record(zod.string(), zod.string()) })

const pathGroups = zod.object({ path: zod.string() })

const quotedSourceGroups = zod.object({ code: zod.string(), path: zod.string() })

const rowGroups = zod.object({ cells: zod.string() })

const scenario = zod.enum(OPTIONAL_FEATURE.SCENARIO)

const table = zod.object({ columns: zod.looseObject({}) })

const snapshot = zod.object({ tables: zod.record(zod.string(), table) })

const snippet = zod.object({
  description: zod.string().optional(),
  metaDescription: zod.string().optional(),
  metaTitle: zod.string().optional(),
  tags: zod.array(zod.string()).default([]),
  title: zod.string(),
})

const title = zod.object({ title: zod.string() })

export const checksZodSchemas = {
  checkOwnSkillsSkillFrontmatter,
  checkSkillsSkillFrontmatter,
  code,
  dates,
  frontmatter,
  linkGroups,
  messageTree,
  meta,
  name,
  packageManifest,
  pathGroups,
  quotedSourceGroups,
  rowGroups,
  scenario,
  snapshot,
  snippet,
  title,
  yamlChildren,
  yamlComment,
}
