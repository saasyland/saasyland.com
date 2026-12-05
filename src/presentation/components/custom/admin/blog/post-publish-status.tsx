import type { JSX, ReactNode } from "react"

import { useQuery } from "@tanstack/react-query"
import { CircleCheck, CircleDashed, CircleX, ExternalLink, LoaderCircle } from "lucide-react"
import { Link } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { GITHUB_PULL_REQUEST_STATE } from "~/src/integrations/github-app/github-app.constants"

import { PUBLISH_STATUS_POLL_MS } from "~/src/data/admin-blog"

import { cn } from "~/src/lib/cn"
import { type PublishStatus, branchUrl, publishStatusQuery } from "~/src/lib/post-editor"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

const STEP_STATE = {
  DONE: "done",
  FAILED: "failed",
  RUNNING: "running",
  WAITING: "waiting",
} as const

type StepState = (typeof STEP_STATE)[keyof typeof STEP_STATE]

const STEP_ICONS = {
  [STEP_STATE.DONE]: CircleCheck,
  [STEP_STATE.FAILED]: CircleX,
  [STEP_STATE.RUNNING]: LoaderCircle,
  [STEP_STATE.WAITING]: CircleDashed,
} as const

type PullRequest = NonNullable<PublishStatus["pullRequest"]>

const LINK_CLASSES =
  "inline-flex items-center gap-1 rounded-sm text-spec text-foreground underline-offset-4 outline-none hover:underline data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-focus-visible:outline-solid"

const ExternalTextLink = ({ children, href }: { readonly children: ReactNode; readonly href: string }): JSX.Element => (
  <Link className={LINK_CLASSES} href={href} rel="noreferrer" target="_blank">
    {children}
    <ExternalLink aria-hidden className="size-3 text-muted-foreground" />
  </Link>
)

const Step = ({
  children,
  label,
  state,
}: {
  readonly children: ReactNode
  readonly label: string
  readonly state: StepState
}): JSX.Element => {
  const Icon = STEP_ICONS[state]

  return (
    <li className="flex gap-3" data-state={state}>
      <Icon
        aria-hidden
        className={cn("mt-0.5 size-4 shrink-0", {
          "animate-spin text-muted-foreground": state === STEP_STATE.RUNNING,
          "text-destructive": state === STEP_STATE.FAILED,
          "text-muted-foreground/70": state === STEP_STATE.WAITING,
          "text-ring": state === STEP_STATE.DONE,
        })}
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <div className="flex flex-col gap-0.5 text-spec text-muted-foreground">{children}</div>
      </div>
    </li>
  )
}

const checksState = ({ checks }: PullRequest): StepState => {
  if (checks.failed.length > 0) {
    return STEP_STATE.FAILED
  }
  return checks.pending > 0 ? STEP_STATE.RUNNING : STEP_STATE.DONE
}

const PullRequestSteps = ({ pullRequest }: { readonly pullRequest: PullRequest }): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor.status")

  const isOpen = pullRequest.state === GITHUB_PULL_REQUEST_STATE.OPEN || pullRequest.isMerged
  const { failed, passed, pending } = pullRequest.checks

  return (
    <>
      <Step label={t("pullRequest")} state={isOpen ? STEP_STATE.DONE : STEP_STATE.FAILED}>
        <span>{t(isOpen ? "pullRequestOpen" : "pullRequestClosed", { number: pullRequest.number })}</span>
        <ExternalTextLink href={pullRequest.url}>{t("openPullRequest")}</ExternalTextLink>
      </Step>
      <Step label={t("checks")} state={checksState(pullRequest)}>
        {failed.length > 0 && <span>{t("checksFailed", { failed: failed.length })}</span>}
        {failed.map(({ name, url }) => (
          <ExternalTextLink href={url} key={url}>
            {name}
          </ExternalTextLink>
        ))}
        {pending > 0 && <span>{t("checksPending", { pending })}</span>}
        {passed > 0 && <span>{t("checksPassed", { passed })}</span>}
      </Step>
      <Step label={t("merge")} state={pullRequest.isMerged ? STEP_STATE.DONE : STEP_STATE.WAITING}>
        <span>{t(pullRequest.isMerged ? "merged" : "notMerged")}</span>
      </Step>
    </>
  )
}

export const PostPublishStatus = ({ hasDraft, slug }: { readonly hasDraft: boolean; readonly slug: string }): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor.status")

  const { data } = useQuery({
    ...publishStatusQuery({ slug }),
    refetchInterval: (query) => (query.state.data?.pullRequest?.isMerged === false ? PUBLISH_STATUS_POLL_MS : false),
  })

  const pullRequest = data?.pullRequest

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ol aria-busy={data === undefined} className="flex flex-col gap-4">
          <Step label={t("draft")} state={hasDraft ? STEP_STATE.DONE : STEP_STATE.WAITING}>
            <span>{t(hasDraft ? "draftSaved" : "draftNone")}</span>
            {hasDraft && <ExternalTextLink href={branchUrl(slug)}>{t("openBranch")}</ExternalTextLink>}
          </Step>
          {pullRequest !== undefined && <PullRequestSteps pullRequest={pullRequest} />}
          {pullRequest === undefined && (
            <Step label={t("pullRequest")} state={STEP_STATE.WAITING}>
              <span>{t(data === undefined ? "loading" : "pullRequestNone")}</span>
            </Step>
          )}
        </ol>
      </CardContent>
    </Card>
  )
}
