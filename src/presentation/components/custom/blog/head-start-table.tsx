import type { JSX } from "react"

import defaultMdxComponents from "fumadocs-ui/mdx"
import { useTranslations } from "use-intl/react"

import { HEAD_START } from "~/src/modules/_core/constants/head-start"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { useFormat } from "~/src/hooks/intl/use-format"

export const HeadStartTable = (): JSX.Element => {
  const format = useFormat()
  const t = useTranslations("pages.blog.headStart")

  return (
    <defaultMdxComponents.table>
      <thead>
        <tr>
          <th>{t("columns.work")}</th>
          <th>{t("columns.layers")}</th>
          <th>{t("columns.hours")}</th>
        </tr>
      </thead>
      <tbody>
        {HEAD_START.ROWS.map(({ high, id, layers, low }) => (
          <tr key={id}>
            <td>{t(`rows.${id}`, { coverageThreshold: REPOSITORY_FACTS.coverageThreshold })}</td>
            <td>{format.list(layers.map((layer) => <code key={layer}>{layer}</code>))}</td>
            <td>{t("hours", { high, low })}</td>
          </tr>
        ))}
        <tr>
          <td>
            <strong>{t("total")}</strong>
          </td>
          <td />
          <td>
            <strong>{t("hours", { high: REPOSITORY_FACTS.headStartHighHours, low: REPOSITORY_FACTS.headStartLowHours })}</strong>
          </td>
        </tr>
      </tbody>
    </defaultMdxComponents.table>
  )
}
