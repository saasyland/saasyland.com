import { Fragment, type JSX } from "react"

import { useTranslations } from "use-intl/react"

import { changelogPagePath, changelogPagerPages } from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "~/src/presentation/components/shadcn/pagination"

interface ChangelogPagerProps {
  readonly page: number
  readonly pages: number
}

export const ChangelogPager = ({ page, pages }: ChangelogPagerProps): JSX.Element => {
  const t = useTranslations("components.custom.changelog-pager")
  const shown = changelogPagerPages({ page, pages })

  return (
    <Pagination ariaLabel={t("label")} className="not-prose mt-12">
      <PaginationContent>
        {page > FUMADOCS.CHANGELOG.FIRST_PAGE && (
          <PaginationItem>
            <PaginationPrevious ariaLabel={t("newer")} href={changelogPagePath(page - 1)} rel="prev" text={t("newer")} />
          </PaginationItem>
        )}
        {shown.map((number, index) => (
          <Fragment key={number}>
            {number - (shown[index - 1] ?? number) > 1 && (
              <PaginationItem>
                <PaginationEllipsis />
              </PaginationItem>
            )}
            <PaginationItem>
              <PaginationLink aria-label={t("page", { page: number })} href={changelogPagePath(number)} isActive={number === page}>
                {number}
              </PaginationLink>
            </PaginationItem>
          </Fragment>
        ))}
        {page < pages && (
          <PaginationItem>
            <PaginationNext ariaLabel={t("older")} href={changelogPagePath(page + 1)} rel="next" text={t("older")} />
          </PaginationItem>
        )}
      </PaginationContent>
    </Pagination>
  )
}
