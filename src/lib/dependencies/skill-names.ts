import * as zod from "zod"

const SKILL_NAMES = /\bskills? (?<names>`[\w-]+`(?:(?:, | and )`[\w-]+`)*)/gu
const CODE_SPAN = /`(?<name>[\w-]+)`/gu

const skillNamesSchema = zod.object({ names: zod.string() })
const skillNameSchema = zod.object({ name: zod.string() })

export const namedSkills = (source: string): string[] =>
  [...source.matchAll(SKILL_NAMES)]
    .map(({ groups }) => skillNamesSchema.parse(groups).names)
    .flatMap((names) => Array.from(names.matchAll(CODE_SPAN), ({ groups }) => skillNameSchema.parse(groups).name))
