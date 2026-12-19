import { Accordion, Accordions } from "@fumadocs/base-ui/components/accordion"
import { Step, Steps } from "@fumadocs/base-ui/components/steps"
import { Tab, Tabs } from "@fumadocs/base-ui/components/tabs"
import defaultMdxComponents from "@fumadocs/base-ui/mdx"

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
import { LegalNotice } from "~/src/presentation/components/custom/mdx/legal-notice"
import { MdxCard } from "~/src/presentation/components/custom/mdx/mdx-card"
import { MdxCode } from "~/src/presentation/components/custom/mdx/mdx-code"
import { MDX_HEADINGS } from "~/src/presentation/components/custom/mdx/mdx-headings"
import { MdxLink } from "~/src/presentation/components/custom/mdx/mdx-link"
import { MdxListItem } from "~/src/presentation/components/custom/mdx/mdx-list-item"
import { SkillFile } from "~/src/presentation/components/custom/mdx/skill-file"
import { RepositoryFact } from "~/src/presentation/components/custom/repository-fact/repository-fact"
import { RepositoryTable } from "~/src/presentation/components/custom/repository-fact/repository-table"
import { ScaffoldCommand } from "~/src/presentation/components/custom/scaffold-command"
import { TierPrice } from "~/src/presentation/components/custom/tier-price"
import { TierPriceInHours } from "~/src/presentation/components/custom/tier-price-in-hours"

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
