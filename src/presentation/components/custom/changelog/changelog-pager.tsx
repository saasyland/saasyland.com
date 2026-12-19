import { Fragment, type JSX } from "react"

import { useTranslations } from "use-intl/react"

import { CHANGELOG_FIRST_PAGE } from "~/src/data/changelog"

import { changelogPagePath } from "~/src/lib/changelog-page"

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "~/src/presentation/components/shadcn/pagination"

const NEIGHBOUR_PAGES = 1

interface ChangelogPagerProps {
  readonly page: number
  readonly pages: number
}

const shownPages = ({ page, pages }: ChangelogPagerProps): number[] =>
  Array.from({ length: pages }, (_, index) => CHANGELOG_FIRST_PAGE + index).filter(
    (shown) => shown === CHANGELOG_FIRST_PAGE || shown === pages || Math.abs(shown - page) <= NEIGHBOUR_PAGES,
  )

export const ChangelogPager = ({ page, pages }: ChangelogPagerProps): JSX.Element => {
  const t = useTranslations("components.custom.changelog-pager")
  const shown = shownPages({ page, pages })

  return (
    <Pagination ariaLabel={t("label")} className="not-prose mt-12">
      <PaginationContent>
        {page > CHANGELOG_FIRST_PAGE && (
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
