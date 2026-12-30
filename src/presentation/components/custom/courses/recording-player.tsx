import type { ComponentProps, JSX } from "react"

import { useHydrated } from "@tanstack/react-router"
import { I18nProvider } from "@videojs/react/i18n"
import { HlsVideo } from "@videojs/react/media/hls-video"
import { VideoSkin } from "@videojs/react/video"
import "@videojs/react/video/skin.css"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { getLocaleName } from "~/src/modules/_core/utils/locale"
import { VIDEO } from "~/src/modules/video/video.constants"
import type { Video } from "~/src/modules/video/video.types"

interface RecordingPlayerProps extends Pick<ComponentProps<typeof VideoSkin>, "className">, Pick<ComponentProps<"img">, "sizes"> {
  readonly onEnded?: () => void
  readonly onPause?: (seconds: number) => void
  readonly onProgress?: (seconds: number) => void
  readonly playback: Video["playback"]
  readonly startAt?: number
  readonly title: string
}

export const RecordingPlayer = ({
  className,
  onEnded,
  onPause,
  onProgress,
  playback,
  sizes,
  startAt = 0,
  title,
}: RecordingPlayerProps): JSX.Element => {
  const locale = getCurrentLocale()
  const hydrated = useHydrated()

  return (
    <I18nProvider locale={locale}>
      <VideoSkin
        className={cn(
          "aspect-video h-auto w-full overflow-hidden rounded-lg border border-border bg-black [--media-accent-color:var(--color-ring)] [--media-accent-text-color:var(--color-background)] [--media-border-radius:var(--radius-lg)] [--media-font-family:var(--font-sans)]",
          className,
        )}
        renderPoster={
          <img
            alt={title}
            aria-hidden
            sizes={sizes}
            src={playback.poster}
            srcSet={`${playback.posterSmall} ${VIDEO.POSTER.SMALL_WIDTH}w, ${playback.poster} ${VIDEO.POSTER.WIDTH}w`}
          />
        }
      >
        {hydrated && (
          <HlsVideo
            className="absolute inset-0 size-full"
            onEnded={() => onEnded?.()}
            onLoadedMetadata={({ currentTarget }) => {
              if (startAt > 0 && !currentTarget.seeking) {
                currentTarget.currentTime = startAt
              }
            }}
            onPause={({ currentTarget }) => {
              if (currentTarget.ended) {
                return
              }

              onPause?.(currentTarget.currentTime)
            }}
            onTimeUpdate={(event) => onProgress?.(event.currentTarget.currentTime)}
            playsInline
            preload="metadata"
            src={playback.src}
          >
            <track default kind="metadata" label="thumbnails" src={playback.storyboard} />
            {playback.captions.map((caption) => (
              <track
                default={caption.locale === locale}
                key={caption.locale}
                kind="captions"
                label={getLocaleName(caption.locale)}
                src={caption.src}
                srcLang={caption.locale}
              />
            ))}
          </HlsVideo>
        )}
      </VideoSkin>
    </I18nProvider>
  )
}
