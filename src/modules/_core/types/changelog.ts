export interface Changelog {
  contents: {
    readonly days: readonly Changelog["day"][]
    readonly unreleased: readonly Changelog["entry"][]
  }
  day: {
    readonly date: string
    readonly entries: readonly Changelog["mergedEntry"][]
  }
  entry: {
    readonly key: string
    readonly source: string
  }
  mergedEntry: Changelog["entry"] & {
    readonly release: string | undefined
  }
}
