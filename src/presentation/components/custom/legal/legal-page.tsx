import type { ComponentProps, JSX, ReactNode } from "react"

import { WebPageStructuredData } from "~/src/presentation/components/custom/document/web-page-structured-data"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

interface LegalPageProps extends Omit<ComponentProps<typeof ContentPage>, "children"> {
  readonly lastUpdated: string
  readonly page: ComponentProps<typeof WebPageStructuredData>
  readonly sections: readonly { readonly text: ReactNode; readonly title: string }[]
}

export const LegalPage = ({ lastUpdated, page, sections, ...props }: LegalPageProps): JSX.Element => (
  <>
    <WebPageStructuredData {...page} />
    <ContentPage {...props}>
      <p className="mt-6 text-spec text-muted-foreground">{lastUpdated}</p>
      <div className="mt-12 flex max-w-3xl flex-col gap-10">
        {sections.map(({ text, title }) => (
          <section key={title} className="flex flex-col gap-3">
            <h2 className="text-xl font-medium text-foreground">{title}</h2>
            <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{text}</p>
          </section>
        ))}
      </div>
    </ContentPage>
  </>
)
