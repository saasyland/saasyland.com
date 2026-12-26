import { definePlugin, defineRule } from "vite-plus/lint/plugins"

import { classTokenVisitor, styleKeyVisitor } from "./class-text.ts"

const SCALE = new Set(["full", "lg", "md", "none", "sm", "[inherit]"])

const RADIUS_UTILITY = /^rounded(?:-(?:ss|se|ee|es|tl|tr|br|bl|s|e|t|r|b|l))?(?:-(?<step>.*))?$/u

const ARBITRARY_PROPERTY = /^\[(?<property>[\w-]+):(?<value>.+)\]$/u

const RADIUS_PROPERTY = /^border(?:-[a-z]+)*-radius$/u

const CUSTOM_RADIUS_PROPERTY = /^--[\w-]*radius$/u

const SCALE_VARIABLE = /^var\(--radius(?:-(?:sm|md|lg))?\)$/u

const STYLE_KEY = "borderRadius"

const arbitraryProperty = (utility: string): { property: string; value: string } => {
  const { property = "", value = "" } = ARBITRARY_PROPERTY.exec(utility)?.groups ?? {}

  return { property, value }
}

const isOffScaleStep = (utility: string): boolean => {
  const match = RADIUS_UTILITY.exec(utility)

  return Boolean(match && !SCALE.has(match.groups?.["step"] ?? ""))
}

const isRadiusProperty = (utility: string): boolean => RADIUS_PROPERTY.test(arbitraryProperty(utility).property)

const isOffScaleCustomRadius = (utility: string): boolean => {
  const { property, value } = arbitraryProperty(utility)

  return CUSTOM_RADIUS_PROPERTY.test(property) && !SCALE_VARIABLE.test(value)
}

const RADIUS_PROBLEMS = [
  { isProblem: isOffScaleStep, messageId: "step" },
  { isProblem: isRadiusProperty, messageId: "property" },
  { isProblem: isOffScaleCustomRadius, messageId: "custom" },
] as const

export const noOffScale = defineRule({
  create: (context) => ({
    ...classTokenVisitor((node, tokens) => {
      for (const { utility } of tokens) {
        const problem = RADIUS_PROBLEMS.find(({ isProblem }) => isProblem(utility))
        if (problem) {
          context.report({ data: { utility }, messageId: problem.messageId, node })
        }
      }
    }),
    ...styleKeyVisitor({ context, key: STYLE_KEY }),
  }),

  meta: {
    docs: {
      description:
        "Corners take their radius from the scale in globals.css: rounded-sm, rounded-md, rounded-lg, rounded-full or rounded-none.",
    },
    messages: {
      custom: "{{utility}} gives a component a radius outside the scale. Set it to var(--radius-sm), var(--radius-md) or var(--radius-lg).",
      property: "{{utility}} sets a corner radius outside the scale. Use a rounded-* class from the scale.",
      step: "{{utility}} is not on the radius scale. Use rounded-sm (4px) for inner elements, rounded-md (6px) for controls, rounded-lg (8px) for surfaces, rounded-full for circles and pills, or rounded-none.",
      style: "A radius in a style object bypasses the scale. Use a rounded-* class from the scale.",
    },
    type: "problem",
  },
})

export default definePlugin({
  meta: { name: "radius" },
  rules: { "no-off-scale": noOffScale },
})
