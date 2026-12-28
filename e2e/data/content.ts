import { globSync } from "node:fs"
import { basename } from "node:path"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import { ROUTES } from "~/src/routes"

const POST_ENDING = `.${I18N.DEFAULT_LOCALE}.mdx`
const [postFile = ""] = globSync(`content/blog/*${POST_ENDING}`).toSorted(codeUnitOrder)

export const DOCS_PAGE = `${ROUTES.DOCS.INDEX}/conventions/components`
export const BLOG_POST_SLUG = basename(postFile, POST_ENDING)
export const BLOG_POST = `${ROUTES.BLOG.INDEX}/${BLOG_POST_SLUG}`
