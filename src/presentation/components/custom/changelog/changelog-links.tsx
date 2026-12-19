import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

const SHORT_COMMIT_LENGTH = 7

export type ChangelogLinksProps = ({ readonly commit: string } | { readonly pullRequest: string }) & { readonly release?: string }

export const ChangelogLinks = (props: ChangelogLinksProps): JSX.Element => {
  const t = useTranslations("components.custom.changelog-links")

  return (
    <>
      {"pullRequest" in props && (
        <a aria-label={t("pullRequest", { number: props.pullRequest })} href={`${APP_GITHUB_URL}/pull/${props.pullRequest}`}>
          {`#${props.pullRequest}`}
        </a>
      )}
      {"commit" in props && (
        <a
          aria-label={t("commit", { commit: props.commit.slice(0, SHORT_COMMIT_LENGTH) })}
          href={`${APP_GITHUB_URL}/commit/${props.commit}`}
        >
          {props.commit.slice(0, SHORT_COMMIT_LENGTH)}
        </a>
      )}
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
