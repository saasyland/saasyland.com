import { type SQL, sql } from "drizzle-orm"

import { anyTranslationContains, containsText } from "~/src/integrations/drizzle-orm/drizzle.search"

import { course } from "~/src/modules/course/course.schema"

export const titleOrSlugContains = (text = ""): SQL[] => {
  if (text === "") {
    return []
  }

  return [sql`(${anyTranslationContains({ column: course.title, text })} or ${containsText({ column: course.slug, text })})`]
}
