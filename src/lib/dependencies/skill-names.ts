import { dependenciesZodSchemas } from "~/src/modules/_core/zod/dependencies"

const SKILL_NAMES = /\bskills? (?<names>`[\w-]+`(?:(?:, | and )`[\w-]+`)*)/gu
const CODE_SPAN = /`(?<name>[\w-]+)`/gu

export const namedSkills = (source: string): string[] =>
  [...source.matchAll(SKILL_NAMES)]
    .map(({ groups }) => dependenciesZodSchemas.skillNames.parse(groups).names)
    .flatMap((names) => Array.from(names.matchAll(CODE_SPAN), ({ groups }) => dependenciesZodSchemas.skillName.parse(groups).name))
