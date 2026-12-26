import { loadOnce } from "~/src/lib/docs/load-once"

const loaded = new Map<string, Promise<string>>()

const importSkillFile = async (name: string): Promise<string> => {
  const { skillFiles }: { readonly skillFiles: Readonly<Record<string, string>> } = await import("~/.source/repository-facts/skills")

  return skillFiles[name] ?? ""
}

export const loadSkillFile = (name: string): Promise<string> => loadOnce({ cache: loaded, load: () => importSkillFile(name), name })
