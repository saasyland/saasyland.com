interface SharedPost {
  readonly title: string
  readonly url: string
}

const ABORT_ERROR = "AbortError"

export const postShareLinks = ({ title, url }: SharedPost) => {
  const sharedTitle = encodeURIComponent(title)
  const sharedUrl = encodeURIComponent(url)
  const sharedText = encodeURIComponent(`${title} ${url}`)

  return {
    bluesky: `https://bsky.app/intent/compose?text=${sharedText}`,
    email: `mailto:?subject=${sharedTitle}&body=${sharedUrl}`,
    hackerNews: `https://news.ycombinator.com/submitlink?u=${sharedUrl}&t=${sharedTitle}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${sharedUrl}`,
    reddit: `https://www.reddit.com/submit?url=${sharedUrl}&title=${sharedTitle}`,
    x: `https://x.com/intent/post?text=${sharedTitle}&url=${sharedUrl}`,
  }
}

export const isShareCancelled = (error: unknown): boolean => error instanceof DOMException && error.name === ABORT_ERROR
