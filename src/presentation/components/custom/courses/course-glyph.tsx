import type { ComponentProps, JSX } from "react"

import { BookOpen, Bot, Code, Layers, type LucideIcon, MapIcon, MessagesSquare, Rocket, Scale, ShieldCheck, Sparkles } from "lucide-react"

import { COURSE_ICON } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

const COURSE_GLYPHS: Record<Course["select"]["icon"], LucideIcon> = {
  [COURSE_ICON.BOOK_OPEN]: BookOpen,
  [COURSE_ICON.BOT]: Bot,
  [COURSE_ICON.CODE]: Code,
  [COURSE_ICON.LAYERS]: Layers,
  [COURSE_ICON.MAP]: MapIcon,
  [COURSE_ICON.MESSAGES_SQUARE]: MessagesSquare,
  [COURSE_ICON.ROCKET]: Rocket,
  [COURSE_ICON.SCALE]: Scale,
  [COURSE_ICON.SHIELD_CHECK]: ShieldCheck,
  [COURSE_ICON.SPARKLES]: Sparkles,
}

interface CourseGlyphProps extends ComponentProps<LucideIcon> {
  readonly icon: Course["select"]["icon"]
}

export const CourseGlyph = ({ icon, ...props }: CourseGlyphProps): JSX.Element => {
  const Glyph = COURSE_GLYPHS[icon]

  return <Glyph {...props} />
}
