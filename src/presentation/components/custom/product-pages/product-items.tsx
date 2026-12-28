import type { JSX, ReactNode } from "react"

export const ProductItems = ({
  items,
}: {
  readonly items: readonly {
    readonly body: ReactNode
    readonly id: string
    readonly label: string
  }[]
}): JSX.Element => (
  <dl className="divide-y divide-border border-y border-border">
    {items.map(({ body, id, label }) => (
      <div className="grid gap-x-10 py-6 md:grid-cols-[15rem_1fr] md:items-baseline md:py-7" key={id}>
        <dt className="text-title text-foreground">{label}</dt>
        <dd className="mt-2 max-w-[62ch] text-body text-pretty text-muted-foreground md:mt-0">{body}</dd>
      </div>
    ))}
  </dl>
)
