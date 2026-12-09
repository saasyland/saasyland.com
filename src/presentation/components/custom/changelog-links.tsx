import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

const SHORT_COMMIT_LENGTH = 7

const ENTRY_LINKS_CLASS_NAME =
  "[&_li>a[aria-label]]:text-body-sm [&_li>a[aria-label]]:font-normal [&_li>a[aria-label]]:whitespace-nowrap [&_li>a[aria-label]]:text-muted-foreground [&_li>a[aria-label]]:tabular-nums [&_li>a[aria-label]]:underline [&_li>a[aria-label]]:decoration-muted-foreground/40 [&_li>a[aria-label]]:decoration-from-font [&_li>a[aria-label]]:underline-offset-4 [&_li>a[aria-label]]:opacity-100 [&_li>a[aria-label]]:transition-colors [&_li>a[aria-label]]:duration-200 [&_li>a[aria-label]]:ease-exp [&_li>a[aria-label]]:hover:text-foreground [&_li>a[aria-label]]:hover:decoration-current [&_li>a[aria-label]]:motion-reduce:transition-none"

export const ChangelogDays = ({ children }: { readonly children: ReactNode }): JSX.Element => (
  <div className={ENTRY_LINKS_CLASS_NAME}>{children}</div>
)

export type ChangelogLinksProps = ({ readonly commit: string } | { readonly pullRequest: string }) & { readonly release?: string }

const ChangelogSourceLink = (props: ChangelogLinksProps): JSX.Element => {
  const t = useTranslations("components.custom.changelog-links")

  if ("pullRequest" in props) {
    return (
      <a aria-label={t("pullRequest", { number: props.pullRequest })} href={`${APP_GITHUB_URL}/pull/${props.pullRequest}`}>
        {`#${props.pullRequest}`}
      </a>
    )
  }

  const commit = props.commit.slice(0, SHORT_COMMIT_LENGTH)

  return (
    <a aria-label={t("commit", { commit })} href={`${APP_GITHUB_URL}/commit/${props.commit}`}>
      {commit}
    </a>
  )
}

export const ChangelogLinks = (props: ChangelogLinksProps): JSX.Element => {
  const t = useTranslations("components.custom.changelog-links")

  return (
    <>
      <ChangelogSourceLink {...props} />
      {props.release !== undefined && (
        <>
          {" "}
          <a aria-label={t("release", { tag: props.release })} href={`${APP_GITHUB_URL}/releases/tag/${props.release}`}>
            {props.release}
          </a>
        </>
      )}
    </>
  )
}
