import type { JSX, ReactNode } from "react"

interface ProductFaqEntry {
  readonly answer: ReactNode
  readonly id: string
  readonly question: string
}

export const ProductFaqList = ({ entries }: { readonly entries: readonly ProductFaqEntry[] }): JSX.Element => (
  <div className="grid gap-x-16 gap-y-10 md:grid-cols-2">
    {entries.map(({ answer, id, question }) => (
      <div key={id}>
        <h3 className="text-title text-balance text-foreground">{question}</h3>
        <p className="mt-3 max-w-[62ch] text-body text-pretty text-muted-foreground">{answer}</p>
      </div>
    ))}
  </div>
)
