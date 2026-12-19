import type { JSX } from "react"

interface ChurnFigureProps {
  readonly detail: string
  readonly label: string
  readonly value: string
}

export const ChurnFigure = ({ detail, label, value }: ChurnFigureProps): JSX.Element => (
  <div>
    <dt className="text-label text-muted-foreground uppercase">{label}</dt>
    <dd className="mt-1 flex flex-col gap-1">
      <span className="text-headline-support text-foreground tabular-nums">{value}</span>
      <span className="text-spec text-muted-foreground">{detail}</span>
    </dd>
  </div>
)
