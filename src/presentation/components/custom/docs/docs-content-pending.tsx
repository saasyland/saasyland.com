import type { JSX, PropsWithChildren } from "react"

import { DocsTocPending } from "~/src/presentation/components/custom/docs/docs-toc-pending"

export const DocsContentPending = ({ children }: PropsWithChildren): JSX.Element => (
  <>
    <main aria-busy="true" className="grid justify-items-center [grid-area:main]">
      {children}
    </main>
    <div className="sticky top-(--fd-docs-row-1) flex h-[calc(var(--fd-docs-height)-var(--fd-docs-row-1))] w-(--fd-toc-width) flex-col pe-4 pt-12 pb-2 text-sm [grid-area:toc] max-xl:hidden xl:layout:[--fd-toc-width:var(--container-docs-toc)]">
      <DocsTocPending />
    </div>
  </>
)
