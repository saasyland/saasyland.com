import type { ComponentProps, JSX, PropsWithChildren } from "react"

import { useTranslations } from "use-intl/react"

import type { Settings } from "~/src/modules/_core/types/settings"

import { Card, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"
import { TabsContent } from "~/src/presentation/components/shadcn/tabs"

interface SettingsSectionProps extends PropsWithChildren<Omit<ComponentProps<typeof TabsContent>, "children" | "id">> {
  readonly id: Settings["tab"]
}

export const SettingsSection = ({ children, id, ...props }: SettingsSectionProps): JSX.Element => {
  const t = useTranslations("components.custom.settings.sections")

  return (
    <TabsContent className="min-w-0" id={id} {...props}>
      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle>
            <h2>{t(`${id}.title`)}</h2>
          </CardTitle>
          <CardDescription>{t(`${id}.description`)}</CardDescription>
        </CardHeader>
        <FieldGroup className="gap-0 divide-y divide-border">{children}</FieldGroup>
      </Card>
    </TabsContent>
  )
}
