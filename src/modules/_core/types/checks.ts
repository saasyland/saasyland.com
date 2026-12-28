import type { CHECKS } from "~/src/modules/_core/constants/checks"

export interface Checks {
  codeBlock: {
    readonly info: string
    readonly line: number
    readonly lines: readonly string[]
  }
  ownSkill: {
    readonly body: string
    readonly description: string
    readonly folder: string
    readonly name: string
    readonly personOnly: boolean
    readonly references: readonly Checks["skillReference"][]
    readonly sections: readonly string[]
    readonly source: string
  }
  proseLine: {
    readonly line: number
    readonly text: string
  }
  reference: {
    readonly context: (typeof CHECKS.PATH_CONTEXT)[keyof typeof CHECKS.PATH_CONTEXT]
    readonly kind: Checks["referenceKind"]
    readonly line: number
    readonly name: string
  }
  referenceKind: (typeof CHECKS.REFERENCE_KIND)[keyof typeof CHECKS.REFERENCE_KIND]
  repository: {
    readonly entries: readonly string[]
    readonly entrySet: ReadonlySet<string>
    readonly folders: ReadonlySet<string>
    readonly ignored: ReadonlySet<string>
    readonly names: ReadonlySet<string>
    readonly scripts: readonly string[]
    readonly words: ReadonlySet<string>
  }
  scriptTargets: {
    readonly isBinary: (name: string) => boolean
    readonly isGone: (file: string) => boolean
  }
  skillReference: {
    readonly isFile: boolean
    readonly name: string
    readonly source: string
  }
  skillRepository: {
    readonly agentsFile: string
    readonly checkNames: ReadonlySet<string>
    readonly isPath: (path: string) => boolean
    readonly lintConfig: string
    readonly linkOf: (name: string) => string
    readonly locales: readonly string[]
    readonly locked: ReadonlySet<string>
    readonly pages: readonly string[]
    readonly read: (path: string) => string
  }
}
