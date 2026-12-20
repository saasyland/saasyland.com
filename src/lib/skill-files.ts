import { loadOnce } from "~/src/lib/load-once"

type SkillFiles = Readonly<Record<string, string>>

const loaded = new Map<string, Promise<SkillFiles>>()

const importSkillFiles = async (): Promise<SkillFiles> => {
  const { skillFiles } = await import("~/.source/repository-facts/skills")

  return skillFiles
}

export const loadSkillFiles = (): Promise<SkillFiles> => loadOnce({ cache: loaded, load: importSkillFiles, name: "skillFiles" })
