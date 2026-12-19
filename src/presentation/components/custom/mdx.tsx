import type { ComponentProps, JSX } from "react"

import { Accordion, Accordions } from "@fumadocs/base-ui/components/accordion"
import { Card } from "@fumadocs/base-ui/components/card"
import { Step, Steps } from "@fumadocs/base-ui/components/steps"
import { Tab, Tabs } from "@fumadocs/base-ui/components/tabs"
import defaultMdxComponents from "@fumadocs/base-ui/mdx"

import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { followAttributes } from "~/src/lib/seo"

import { Alert, AlertDescription, AlertTitle } from "~/src/presentation/components/shadcn/alert"
import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Button } from "~/src/presentation/components/shadcn/button"
import {
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Card as ShadcnCard,
} from "~/src/presentation/components/shadcn/card"
import { Separator } from "~/src/presentation/components/shadcn/separator"
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "~/src/presentation/components/shadcn/table"

import { ActivationLimit } from "~/src/presentation/components/custom/activation-limit"
import { HeadStartTable } from "~/src/presentation/components/custom/blog/head-start-table"
import { PostFaq } from "~/src/presentation/components/custom/blog/post-faq"
import { ChangelogDays } from "~/src/presentation/components/custom/changelog/changelog-days"
import { ChangelogLinks } from "~/src/presentation/components/custom/changelog/changelog-links"
import { ChangelogPager } from "~/src/presentation/components/custom/changelog/changelog-pager"
import { CliRoadmapLater } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-later"
import { CliRoadmapNext } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-next"
import { CliRoadmapNotes } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-notes"
import { CliRoadmapToday } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-today"
import { CliRoadmapWorkingOn } from "~/src/presentation/components/custom/cli-roadmap/cli-roadmap-working-on"
import { DocsMap } from "~/src/presentation/components/custom/docs/docs-map"
import { SectionPages } from "~/src/presentation/components/custom/docs/section-pages"
import { InlineCode } from "~/src/presentation/components/custom/inline-code"
import { LegalNotice } from "~/src/presentation/components/custom/legal-notice"
import { MDX_HEADINGS } from "~/src/presentation/components/custom/mdx-heading"
import { RepositoryFact } from "~/src/presentation/components/custom/repository-fact/repository-fact"
import { RepositoryTable } from "~/src/presentation/components/custom/repository-fact/repository-table"
import { ScaffoldCommand } from "~/src/presentation/components/custom/scaffold-command"
import { SkillFile } from "~/src/presentation/components/custom/skill-file"
import { TierPrice, TierPriceInHours } from "~/src/presentation/components/custom/tier-price"

const INTERNAL_PREFIX = "/"
const TASK_LIST_ITEM = "task-list-item"

const MdxLink = ({ children, href, ...props }: ComponentProps<"a">): JSX.Element => {
  if (href?.startsWith(INTERNAL_PREFIX) === true) {
    return (
      <a href={localizeHref({ href, locale: getCurrentLocale() })} {...followAttributes(href)} {...props}>
        {children}
      </a>
    )
  }

  return (
    <a href={href} {...props}>
      {children}
    </a>
  )
}

const MdxCard = (props: ComponentProps<typeof Card>): JSX.Element => {
  const { href } = props

  if (href?.startsWith(INTERNAL_PREFIX) === true) {
    return <Card {...props} href={localizeHref({ href, locale: getCurrentLocale() })} />
  }

  return <Card {...props} />
}

const MdxCode = ({ children, ...props }: ComponentProps<"code">): JSX.Element => {
  if (typeof children === "string") {
    return <InlineCode {...props}>{children}</InlineCode>
  }

  return <code {...props}>{children}</code>
}

const MdxListItem = ({ children, ...props }: ComponentProps<"li">): JSX.Element => {
  if (props.className === TASK_LIST_ITEM) {
    return (
      <li {...props}>
        <label>{children}</label>
      </li>
    )
  }

  return <li {...props}>{children}</li>
}

export const mdxComponents = {
  ...defaultMdxComponents,
  Accordion,
  Accordions,
  ActivationLimit,
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card: MdxCard,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ChangelogDays,
  ChangelogLinks,
  ChangelogPager,
  CliRoadmapLater,
  CliRoadmapNext,
  CliRoadmapNotes,
  CliRoadmapToday,
  CliRoadmapWorkingOn,
  DocsMap,
  HeadStartTable,
  LegalNotice,
  PostFaq,
  RepositoryFact,
  RepositoryTable,
  ScaffoldCommand,
  SectionPages,
  Separator,
  ShadcnCard,
  SkillFile,
  Step,
  Steps,
  Tab,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TierPrice,
  TierPriceInHours,
  ...MDX_HEADINGS,
  a: MdxLink,
  code: MdxCode,
  li: MdxListItem,
}
