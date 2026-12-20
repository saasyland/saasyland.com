import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

const SHORT_COMMIT_LENGTH = 7

interface ChangelogLinksProps {
  readonly commit?: string
  readonly pullRequest?: string
  readonly release?: string
}

export const ChangelogLinks = ({ commit = "", pullRequest = "", release = "" }: ChangelogLinksProps): JSX.Element => {
  const t = useTranslations("components.custom.changelog-links")

  return (
    <>
      {pullRequest.length > 0 && (
        <a aria-label={t("pullRequest", { number: pullRequest })} href={`${APP_GITHUB_URL}/pull/${pullRequest}`}>
          {`#${pullRequest}`}
        </a>
      )}
      {commit.length > 0 && (
        <a aria-label={t("commit", { commit: commit.slice(0, SHORT_COMMIT_LENGTH) })} href={`${APP_GITHUB_URL}/commit/${commit}`}>
          {commit.slice(0, SHORT_COMMIT_LENGTH)}
        </a>
      )}
      {release.length > 0 && (
        <>
          {" "}
          <a aria-label={t("release", { tag: release })} href={`${APP_GITHUB_URL}/releases/tag/${release}`}>
            {release}
          </a>
        </>
      )}
    </>
  )
}
