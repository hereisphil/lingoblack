/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `?preview=` snapshots and the pseudo-locale exist in this build (`vite.config.ts`). */
  readonly PREVIEWS?: boolean
  /** Floating developer tools show (`vite.config.ts`). */
  readonly DEV_TOOLS?: boolean
  /** A visitor may study a course's first words (#386). Read it through `firstWordsOpen` (`lib/first-words.ts`). */
  readonly FIRST_WORDS?: boolean
  /** Published courses, their words and the words with a story, counted at build time (`course-stats.ts`). */
  readonly COURSE_STATS: {
    courses: number
    words: number
    stories: number
    byCourse: Record<string, { words: number; stories: number }>
  }
}

interface Window {
  /** A dummy project key from a browser test. Read only where `PREVIEWS` is on (`lib/analytics.ts`). */
  __analyticsTestKey?: string
}
