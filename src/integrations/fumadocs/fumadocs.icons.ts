import { type ReactNode, createElement } from "react"

import {
  BookOpen,
  Bot,
  FlaskConical,
  Info,
  Library,
  type LucideIcon,
  Network,
  Palette,
  Plug,
  Rocket,
  Ruler,
  Sparkles,
  Terminal,
  Wrench,
} from "lucide-react"

export const DOCS_ICONS: Readonly<Record<string, LucideIcon>> = {
  BookOpen,
  Bot,
  FlaskConical,
  Info,
  Library,
  Network,
  Palette,
  Plug,
  Rocket,
  Ruler,
  Sparkles,
  Terminal,
  Wrench,
}

export const docsIcon = (name = ""): ReactNode => {
  const Icon = DOCS_ICONS[name]

  return Icon && createElement(Icon)
}
