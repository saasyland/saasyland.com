import type { JSX, ReactNode } from "react"

import { ArrowRight } from "lucide-react"

import { MotionProvider } from "~/src/providers/motion-provider"

import { CopyButton } from "~/src/presentation/components/custom/copy-button"

const CONTAINER_CLASSNAME = "mx-auto w-full max-w-site px-6 py-section md:px-10 md:py-32"

export const ArrowGlyph = (): JSX.Element => (
  <ArrowRight
    aria-hidden
    className="size-3.5 text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
    strokeWidth={2}
  />
)

export const ProductActions = ({ children }: { readonly children: ReactNode }): JSX.Element => (
  <div className="mt-9 flex flex-wrap items-center gap-x-3 gap-y-4">{children}</div>
)

interface CommandCardProps {
  readonly command: string
  readonly copiedLabel: string
  readonly copyLabel: string
  readonly label: string
  readonly note: ReactNode
}

export const CommandCard = ({ command, copiedLabel, copyLabel, label, note }: CommandCardProps): JSX.Element => (
  <div className="mt-14 max-w-2xl overflow-hidden rounded-lg border border-border bg-card">
    <p className="border-b border-border px-4 py-2.5 text-label text-muted-foreground uppercase">{label}</p>
    <div className="flex items-center justify-between gap-4 py-2 pr-2 pl-4">
      <code className="min-w-0 overflow-x-auto font-mono text-spec whitespace-nowrap text-foreground select-all">
        <span aria-hidden className="mr-2 text-muted-foreground/50 select-none">
          $
        </span>
        {command}
      </code>
      <MotionProvider>
        <CopyButton copiedLabel={copiedLabel} copyLabel={copyLabel} value={command} />
      </MotionProvider>
    </div>
    <p className="border-t border-border px-4 py-2.5 text-spec text-pretty text-muted-foreground">{note}</p>
  </div>
)

interface ProductSectionProps {
  readonly children?: ReactNode
  readonly id?: string
  readonly lead?: ReactNode
  readonly title: string
}

export const ProductSection = ({ children, id, lead, title }: ProductSectionProps): JSX.Element => (
  <section className="relative border-t border-border" id={id}>
    <div className={CONTAINER_CLASSNAME}>
      <h2 className="max-w-[22ch] text-headline-peak text-balance text-foreground">{title}</h2>
      {lead !== undefined && <p className="mt-5 max-w-2xl text-lead text-pretty text-muted-foreground">{lead}</p>}
      {children !== undefined && <div className="mt-12 md:mt-16">{children}</div>}
    </div>
  </section>
)

interface ProductItem {
  readonly body: ReactNode
  readonly id: string
  readonly label: string
}

export const ProductItems = ({ items }: { readonly items: readonly ProductItem[] }): JSX.Element => (
  <dl className="divide-y divide-border border-y border-border">
    {items.map(({ body, id, label }) => (
      <div className="grid gap-x-10 py-6 md:grid-cols-[15rem_1fr] md:items-baseline md:py-7" key={id}>
        <dt className="text-title text-foreground">{label}</dt>
        <dd className="mt-2 max-w-[62ch] text-body text-pretty text-muted-foreground md:mt-0">{body}</dd>
      </div>
    ))}
  </dl>
)

interface FaqEntry {
  readonly answer: ReactNode
  readonly id: string
  readonly question: string
}

export const FaqList = ({ entries }: { readonly entries: readonly FaqEntry[] }): JSX.Element => (
  <div className="grid gap-x-16 gap-y-10 md:grid-cols-2">
    {entries.map(({ answer, id, question }) => (
      <div key={id}>
        <h3 className="text-title text-balance text-foreground">{question}</h3>
        <p className="mt-3 max-w-[62ch] text-body text-pretty text-muted-foreground">{answer}</p>
      </div>
    ))}
  </div>
)

interface ProductCallToActionProps {
  readonly children: ReactNode
  readonly lead: ReactNode
  readonly title: string
}

export const ProductCallToAction = ({ children, lead, title }: ProductCallToActionProps): JSX.Element => (
  <section className="relative border-t border-border">
    <div className={CONTAINER_CLASSNAME}>
      <h2 className="max-w-[20ch] text-headline-peak text-balance text-foreground">{title}</h2>
      <p className="mt-5 max-w-2xl text-lead text-pretty text-muted-foreground">{lead}</p>
      <ProductActions>{children}</ProductActions>
    </div>
  </section>
)

export const CODE_TAGS = {
  code: (chunks: ReactNode) => <code className="font-mono text-code whitespace-nowrap text-foreground">{chunks}</code>,
}

export const TEXT_LINK_CLASSNAME =
  "text-foreground underline underline-offset-4 transition-colors duration-200 ease-exp hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
