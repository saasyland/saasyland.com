import type { ComponentProps, JSX } from "react"

import { type NavigateOptions, useRouter } from "@tanstack/react-router"

import { PaletteItem } from "~/src/presentation/components/custom/command-palette/palette-item"

interface PaletteLinkProps extends Omit<ComponentProps<typeof PaletteItem>, "onHoverStart"> {
  readonly link: NavigateOptions
}

export const PaletteLink = ({ link, onAction, ...props }: PaletteLinkProps): JSX.Element => {
  const router = useRouter()

  return (
    <PaletteItem
      {...props}
      onAction={() => {
        onAction?.()
        void router.navigate(link)
      }}
      onHoverStart={() => {
        void router.preloadRoute(link)
      }}
    />
  )
}
