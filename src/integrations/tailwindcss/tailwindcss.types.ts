export interface Tailwindcss {
  classToken: { readonly index: number; readonly text: string }
  design: {
    readonly conflictsIn: (tokens: readonly Tailwindcss["classToken"][]) => string[][]
    readonly fixesIn: (tokens: readonly Tailwindcss["classToken"][]) => (Tailwindcss["classToken"] & { readonly canonical: string })[]
    readonly isClassList: (tokens: readonly Tailwindcss["classToken"][]) => boolean
  }
}
