import { type JSX, useCallback, useState } from "react"

import { ArrowUp } from "lucide-react"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useIsScrollingUp } from "~/src/hooks/browser/use-is-scrolling-up"

import { returnToTop } from "~/src/lib/browser/travel-scroll"

const HALF_SCREEN = "50% 0px 0px 0px"

export const BackToTop = (): JSX.Element => {
  const t = useTranslations("components.custom.back-to-top")
  const isScrollingUp = useIsScrollingUp()

  const [isPastHalfScreen, setIsPastHalfScreen] = useState(false)

  const observeSentinel = useCallback((sentinel: HTMLDivElement): (() => void) => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsPastHalfScreen(!entry.isIntersecting)
        }
      },
      { rootMargin: HALF_SCREEN },
    )
    observer.observe(sentinel)

    return () => {
      observer.disconnect()
    }
  }, [])

  return (
    <>
      <div aria-hidden className="pointer-events-none absolute top-0 left-0 h-px w-px" ref={observeSentinel} />
      <Button
        aria-label={t("label")}
        className={cn(
          "group fixed right-4 bottom-4 z-30 flex size-11 cursor-pointer items-center justify-center rounded-md border border-border bg-background/90 text-muted-foreground transition-[opacity,translate,visibility,color,background-color] duration-200 ease-exp hover:bg-muted hover:text-foreground data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-ring data-pressed:translate-y-px motion-reduce:transition-none md:right-6 md:bottom-6",
          {
            "invisible translate-y-2 opacity-0": !isPastHalfScreen,
            "pointer-events-none translate-y-2 opacity-0 data-focus-visible:pointer-events-auto data-focus-visible:translate-y-0 data-focus-visible:opacity-100":
              isPastHalfScreen && !isScrollingUp,
          },
        )}
        onPress={returnToTop}
      >
        <ArrowUp
          aria-hidden
          className="size-4 transition-transform duration-200 ease-exp group-hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none"
          strokeWidth={1.5}
        />
      </Button>
    </>
  )
}
