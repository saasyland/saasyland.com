import { readFileSync, readdirSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import { parse } from "yaml"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ISSUE_TEMPLATES } from "~/src/modules/_core/constants/issue-templates"
import { TEMPLATE_SECTIONS } from "~/src/modules/_core/constants/template-sections"
import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"

const FORMS_DIRECTORY = ".github/ISSUE_TEMPLATE"
const CHOOSER_FILE = "config.yml"
const PULL_REQUEST_TEMPLATE = ".github/pull_request_template.md"
const DOCS_PAGE = "content/docs/conventions/issues-and-pull-requests"
const NOT_STARTED = "Not started."
const HEADING_PREFIX = "## "
const PREVIEW_MARKERS = /## Preview\n[\s\S]*<!-- saasyland:preview -->[\s\S]*<!-- \/saasyland:preview -->\n\n## Changes/u

const forms = Object.values(ISSUE_TEMPLATES).map((template) => {
  const form = repositoryZodSchemas.issueForm.parse(parse(readFileSync(`${FORMS_DIRECTORY}/${template.file}`, "utf8")))

  return { fields: form.body.flatMap((element) => ("id" in element ? [element] : [])), file: template.file, form, template }
})

describe("the issue forms", () => {
  it("are all in the shared list", () => {
    const files = forms.map(({ file }) => file)

    expect(readdirSync(FORMS_DIRECTORY).filter((file) => file !== CHOOSER_FILE)).toStrictEqual(files)
  })

  it.each(forms)("ask for the parent and the sections of the shared list in $file, in its order", ({ fields, template }) => {
    const asked = [template.parent, ...template.sections].filter(Boolean)

    expect(fields.map(({ attributes }) => attributes.label)).toStrictEqual(asked)
  })

  it.each(forms)("set the type and the labels of the shared list in $file", ({ form, template }) => {
    expect(form.type).toBe(template.type)
    expect(new Set(form.labels)).toStrictEqual(new Set([template.label, ...template.otherLabels]))
  })

  it.each(forms)("start the pull request section of $file with its first state", ({ fields }) => {
    const links = new Set<string>([
      TEMPLATE_SECTIONS.SECTION.PULL_REQUEST_AND_PREVIEW,
      TEMPLATE_SECTIONS.SECTION.PULL_REQUESTS_AND_PREVIEWS,
    ])
    const values = fields.filter(({ attributes }) => links.has(attributes.label)).map(({ attributes }) => attributes.value)

    expect(values.every((value) => value === NOT_STARTED)).toBe(true)
  })
})

describe("the pull request template", () => {
  const template = readFileSync(PULL_REQUEST_TEMPLATE, "utf8")

  it("has the sections of the shared list, in its order", () => {
    const headings = template.split("\n").filter((line) => line.startsWith("#"))

    expect(headings).toStrictEqual(TEMPLATE_SECTIONS.PULL_REQUEST_SECTIONS.map((section) => `${HEADING_PREFIX}${section}`))
  })

  it("keeps the place of the preview link, with the text that waits for it, in the Preview section", () => {
    expect(template).toMatch(PREVIEW_MARKERS)
    expect(template).toContain(TEMPLATE_SECTIONS.PREVIEW_PENDING)
  })
})

describe("the docs page", () => {
  it.each(I18N.SUPPORTED_LOCALES)("explains every section of the shared list in %s", (locale) => {
    const page = readFileSync(`${DOCS_PAGE}.${locale}.mdx`, "utf8")
    const explained = new Set(page.split("\n").map((line) => line.split("|").at(1)?.trim()))

    expect(Object.values(TEMPLATE_SECTIONS.SECTION).filter((section) => !explained.has(`\`${section}\``))).toStrictEqual([])
  })
})
