import type { JSX } from "react"

import { useActiveTextCues, useCreateTextTrack, useTextCues } from "@videojs/react"

import type { Video } from "~/src/modules/video/video.types"

import { scrollIntoList } from "~/src/lib/scroll-into-list"

import { TRANSCRIPT_LIST_CLASS } from "~/src/presentation/components/custom/courses/course-styles"
import { LessonTranscriptCue } from "~/src/presentation/components/custom/courses/lesson-transcript-cue"
import { LessonTranscriptPending } from "~/src/presentation/components/custom/courses/lesson-transcript-pending"
import { LessonTranscriptSection } from "~/src/presentation/components/custom/courses/lesson-transcript-section"

const TRANSCRIPT_TRACK = { kind: "metadata", label: "transcript" } as const

interface LessonTranscriptCuesProps {
  readonly caption: Video["playback"]["captions"][number]
}

export const LessonTranscriptCues = ({ caption }: LessonTranscriptCuesProps): JSX.Element => {
  useCreateTextTrack({ ...TRANSCRIPT_TRACK, language: caption.locale, src: caption.src })
  const cues = useTextCues(TRANSCRIPT_TRACK)

  const [active] = useActiveTextCues(TRANSCRIPT_TRACK)

  if (cues.length === 0) {
    return <LessonTranscriptPending />
  }

  return (
    <LessonTranscriptSection>
      <ol className={TRANSCRIPT_LIST_CLASS} lang={caption.locale}>
        {cues.map((cue) => {
          if (cue.id === active?.id) {
            return <LessonTranscriptCue cue={cue} isActive key={cue.id} ref={scrollIntoList} />
          }

          return <LessonTranscriptCue cue={cue} key={cue.id} />
        })}
      </ol>
    </LessonTranscriptSection>
  )
}
