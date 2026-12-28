import type { ComponentProps, JSX } from "react"

import { BookOpen, Bot, Code, Layers, type LucideIcon, MapIcon, MessagesSquare, Rocket, Scale, ShieldCheck, Sparkles } from "lucide-react"

import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

const COURSE_GLYPHS: Record<Course["select"]["icon"], LucideIcon> = {
  [COURSE.ICON.BOOK_OPEN]: BookOpen,
  [COURSE.ICON.BOT]: Bot,
  [COURSE.ICON.CODE]: Code,
  [COURSE.ICON.LAYERS]: Layers,
  [COURSE.ICON.MAP]: MapIcon,
  [COURSE.ICON.MESSAGES_SQUARE]: MessagesSquare,
  [COURSE.ICON.ROCKET]: Rocket,
  [COURSE.ICON.SCALE]: Scale,
  [COURSE.ICON.SHIELD_CHECK]: ShieldCheck,
  [COURSE.ICON.SPARKLES]: Sparkles,
}

interface CourseGlyphProps extends ComponentProps<LucideIcon> {
  readonly icon: Course["select"]["icon"]
}

export const CourseGlyph = ({ icon, ...props }: CourseGlyphProps): JSX.Element => {
  const Glyph = COURSE_GLYPHS[icon]

  return <Glyph {...props} />
}
