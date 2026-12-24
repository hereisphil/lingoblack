import {
  grammaticalGenderSchema,
  partOfSpeechSchema,
} from "@workspace/schemas/content/card"
import {
  feedbackMoodSchema,
  MAX_FEEDBACK_LENGTH,
} from "@workspace/schemas/api/feedback"
import type { MnemonicStoryPart } from "@workspace/schemas/content/mnemonic"
import {
  DEFAULT_LEARNER_SETTINGS,
  DESIRED_RETENTION_CHOICES,
  GRADING_MODE_CHOICES,
  NEW_WORDS_PER_DAY_CHOICES,
} from "@workspace/schemas/api/settings"
import { progressStateSchema } from "@workspace/schemas/srs/progress"
import {
  exerciseSchema,
  reviewOutcomeSchema,
  type SpellingErrorData,
} from "@workspace/schemas/srs/review"
import { sql, type SQL } from "drizzle-orm"
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core"

/**
 * Timestamps are integer milliseconds (UTC), read as `Date`, so "due before
 * now" is an index range scan. See apps/api/README.md, "Timestamps".
 */

/*
 * Language tags are checked by triggers in 0002_language_tag_checks.sql, not
 * CHECK: adding one rebuilds the table, which on D1 deletes every child row.
 */

const now = sql`(cast(unixepoch('subsecond') * 1000 as integer))`

// Shared by the tables that keep these, as Drizzle's docs suggest for repeated columns.
const updatedAt = integer("updated_at", { mode: "timestamp_ms" })
  .notNull()
  .default(now)
const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(now),
  updatedAt,
}

/**
 * A Zod enum's values as the non-empty tuple Drizzle's `enum` option wants.
 * Zod types `.options` as a plain array, so the check proves it at startup.
 */
function enumValues<T extends string>(schema: {
  readonly options: readonly T[]
}): [T, ...T[]] {
  const [first, ...rest] = schema.options
  if (first === undefined)
    throw new Error("A Zod enum used as a column is empty")
  return [first, ...rest]
}

const PARTS_OF_SPEECH = enumValues(partOfSpeechSchema)
const GENDERS = enumValues(grammaticalGenderSchema)
const PROGRESS_STATES = enumValues(progressStateSchema)
const OUTCOMES = enumValues(reviewOutcomeSchema)
const EXERCISES = enumValues(exerciseSchema)
const MOODS = enumValues(feedbackMoodSchema)

/**
 * `column IN ('a', 'b', …)` from a Zod enum, so SQL refuses what the schemas
 * refuse. The values are our constants, never input, so `sql.raw` is safe.
 */
function oneOf(column: AnySQLiteColumn, values: readonly string[]): SQL {
  const list = values.map((value) => `'${value}'`).join(", ")
  return sql`${column} in ${sql.raw(`(${list})`)}`
}

/**
 * A learner, shaped like Better Auth's `user` model (#108, apps/api/README.md).
 * `uiLocale` is the app's language for this learner, never a course's.
 */
export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: integer("email_verified", { mode: "boolean" })
      .notNull()
      .default(false),
    image: text("image"),
    /** A language tag; checked by a trigger (see the note at the top). */
    uiLocale: text("ui_locale").notNull().default("en"),
    /**
     * The Terms of Service the learner accepted at sign-up, and when (#170).
     * Set by the server, never by a request. `null` before sign-up asked.
     */
    termsVersion: text("terms_version"),
    termsAcceptedAt: integer("terms_accepted_at", { mode: "timestamp_ms" }),
    /**
     * The hash of the invite this account will use up once its email is
     * confirmed (#363). `null` for every account that holds its code already.
     */
    pendingInvite: text("pending_invite"),
    ...timestamps,
  },
  (t) => [index("users_pending_invite_idx").on(t.pendingInvite)]
)

/**
 * Better Auth's `session` model: one row per signed-in browser (#108).
 * Deleted on sign out; `token` is what the session cookie carries.
 */
export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    /** Personal data: listed in the Privacy Policy (#170). */
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    ...timestamps,
  },
  (t) => [index("sessions_user_idx").on(t.userId)]
)

/**
 * Better Auth's `account` model: one way a learner signs in. For email
 * sign-in, `providerId` is `credential` and `password` holds the scrypt hash.
 */
export const accounts = sqliteTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** The learner's id at the provider; their own user id for `credential`. */
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp_ms",
    }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp_ms",
    }),
    scope: text("scope"),
    /** A scrypt hash, never the password. Only on `credential` accounts. */
    password: text("password"),
    ...timestamps,
  },
  (t) => [
    index("accounts_user_idx").on(t.userId),
    // One LingoBlack account per Google account, even if two callbacks race (#107).
    uniqueIndex("accounts_provider_account_unique").on(
      t.providerId,
      t.accountId
    ),
  ]
)

/**
 * The passkey plugin's `passkey` model (#107): one row per passkey a learner
 * added. Only the public key is here; the private key never leaves their device.
 */
export const passkeys = sqliteTable(
  "passkeys",
  {
    id: text("id").primaryKey(),
    /** Which password manager made it, when its AAGUID says. */
    name: text("name"),
    publicKey: text("public_key").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    credentialID: text("credential_id").notNull(),
    /** The authenticator's signature count, to spot a cloned key. */
    counter: integer("counter").notNull(),
    deviceType: text("device_type").notNull(),
    backedUp: integer("backed_up", { mode: "boolean" }).notNull(),
    transports: text("transports"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).default(now),
    aaguid: text("aaguid"),
  },
  (t) => [
    index("passkeys_user_idx").on(t.userId),
    uniqueIndex("passkeys_credential_unique").on(t.credentialID),
  ]
)

/** Better Auth's `verification` model: short-lived tokens, such as a password reset. */
export const verifications = sqliteTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    ...timestamps,
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)]
)

/**
 * Better Auth's `rateLimit` model: tries per client and path. In D1 because a
 * count kept in memory is not shared across Worker instances (#169).
 */
export const rateLimits = sqliteTable("rate_limits", {
  id: text("id").primaryKey(),
  /** The client's IP address and the path, joined by Better Auth. */
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  /** Milliseconds since 1970, as a number: Better Auth compares it itself. */
  lastRequest: integer("last_request").notNull(),
})

/**
 * LingoBlack's own rate-limit counts (#169, #182). Apart from Better Auth's
 * `rate_limits`, which prunes every row older than its own longest window (#185).
 */
export const requestCounts = sqliteTable(
  "request_counts",
  {
    /** The route and who it counts: `lingoblack|reviews|learner:<id>`. */
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    /** When this key's window started, in milliseconds since 1970. */
    windowStart: integer("window_start").notNull(),
  },
  (t) => [check("request_counts_count_check", sql`${t.count} > 0`)]
)

/**
 * A beta invite: one code, one account (#191). Used once `claimed_at` is set;
 * `claimed_by` goes `null` if that account is deleted. README, "Invite codes".
 */
export const invites = sqliteTable(
  "invites",
  {
    /** Hex SHA-256 of the normalized code (`@workspace/schemas/auth/invite`). */
    codeHash: text("code_hash").primaryKey(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(now),
    claimedBy: text("claimed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    claimedAt: integer("claimed_at", { mode: "timestamp_ms" }),
    /** Sign-ups that waited on an email since the code was made, at most `INVITE_TRIES` (#363). */
    tries: integer("tries").notNull().default(0),
    /** Set by `db:invites --revoke`: the code no longer works. */
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
    /** Which channel the code was handed out in, such as `meetup-2027-02` (#213). */
    batch: text("batch"),
  },
  (t) => [
    index("invites_claimed_by_idx").on(t.claimedBy),
    check(
      "invites_claimed_check",
      sql`${t.claimedBy} is null or ${t.claimedAt} is not null`
    ),
  ]
)

/** What learners study. Never called a deck (`.cursor/rules/ui-design.mdc`). */
export const courses = sqliteTable(
  "courses",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    /** What the course teaches: the language of each card's term. A language tag. */
    learningLanguage: text("learning_language").notNull(),
    /** What the answers and example translations are written in. A language tag. */
    answerLanguage: text("answer_language").notNull(),
    /** For the catalog, in `answerLanguage`. README, "Course catalog details". */
    description: text("description"),
    /**
     * When the catalog started listing it; `null` is a hidden draft. Needs a
     * description, source and license: triggers in 0008_published_courses.sql.
     */
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    /** Where the words came from: who wrote them, or the dataset's URL. */
    source: text("source"),
    /** The license the content is under, as shown: `CC BY-SA 4.0`. */
    license: text("license"),
    /** The credit line the license asks for, when it asks for one. */
    attribution: text("attribution"),
    /**
     * The course this one comes after, in the same language (#179). No
     * foreign key: a course file may name one imported later.
     */
    follows: text("follows"),
    ...timestamps,
  },
  (t) => [index("courses_learning_language_idx").on(t.learningLanguage)]
)

/**
 * A course a learner added to their dashboard (#174). Removing one deletes
 * only this row: their `user_progress` stays, so adding it back resumes.
 */
export const enrollments = sqliteTable(
  "enrollments",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    addedAt: integer("added_at", { mode: "timestamp_ms" })
      .notNull()
      .default(now),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.courseId] }),
    // The key starts with the learner, so deleting a course needs its own index.
    index("enrollments_course_idx").on(t.courseId),
  ]
)

/** One word to learn. What the course teaches, never how well anyone knows it. */
export const cards = sqliteTable(
  "cards",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    /** Order within the course. New words are introduced in this order. */
    position: integer("position").notNull(),
    term: text("term").notNull(),
    partOfSpeech: text("part_of_speech", {
      enum: PARTS_OF_SPEECH,
    }).notNull(),
    gender: text("gender", { enum: GENDERS }),
    /** Accepted meanings, a JSON array; the first is shown on reveal. */
    answers: text("answers", { mode: "json" })
      .$type<[string, ...string[]]>()
      .notNull(),
    phonetic: text("phonetic").notNull(),
    exampleText: text("example_text").notNull(),
    exampleTranslation: text("example_translation").notNull(),
    /** A picture of the meaning, for the picture card (#248): a path in apps/web/public/meaning-pictures. */
    meaningImageSrc: text("meaning_image_src"),
    /** Names what the picture shows, in the course's answer language. Required with a picture. */
    meaningImageAlt: text("meaning_image_alt"),
    /** Capitals don't matter for this word, even in strict spelling (#147). Added by migration 0026. */
    ignoreCase: integer("ignore_case", { mode: "boolean" })
      .notNull()
      .default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("cards_course_position_idx").on(t.courseId, t.position),
    check("cards_part_of_speech_check", oneOf(t.partOfSpeech, PARTS_OF_SPEECH)),
    check(
      "cards_gender_check",
      sql`${t.gender} is null or ${oneOf(t.gender, GENDERS)}`
    ),
    check("cards_answers_check", sql`json_array_length(${t.answers}) > 0`),
    check(
      "cards_meaning_image_check",
      sql`(${t.meaningImageSrc} is null) = (${t.meaningImageAlt} is null)`
    ),
    check("cards_ignore_case_check", sql`${t.ignoreCase} in (0, 1)`),
  ]
)

/** A community memory hook for one card. */
export const mnemonics = sqliteTable(
  "mnemonics",
  {
    id: text("id").primaryKey(),
    cardId: text("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    /** Who wrote it. Kept as `null` if the author deletes their account. */
    authorId: text("author_id").references(() => users.id, {
      onDelete: "set null",
    }),
    /** What the story and image description are written in. A language tag. */
    contentLocale: text("content_locale").notNull(),
    /** The story as data, a JSON array of parts, never markup. */
    story: text("story", { mode: "json" })
      .$type<[MnemonicStoryPart, ...MnemonicStoryPart[]]>()
      .notNull(),
    /** A running count for now. A votes table replaces it when voting ships. */
    upvotes: integer("upvotes").notNull().default(0),
    imageSrc: text("image_src"),
    /** Describes the picture, in `contentLocale`. Required with a picture. */
    imageAlt: text("image_alt"),
    ...timestamps,
  },
  (t) => [
    index("mnemonics_card_idx").on(t.cardId),
    check("mnemonics_upvotes_check", sql`${t.upvotes} >= 0`),
    check("mnemonics_story_check", sql`json_array_length(${t.story}) > 0`),
    check(
      "mnemonics_image_check",
      sql`(${t.imageSrc} is null) = (${t.imageAlt} is null)`
    ),
  ]
)

/** Core's `CardProgress`, one column per field; FSRS-7 needs all eleven. For each track a card has. */
const progressColumns = {
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  cardId: text("card_id")
    .notNull()
    .references(() => cards.id, { onDelete: "cascade" }),
  state: text("state", { enum: PROGRESS_STATES }).notNull(),
  due: integer("due", { mode: "timestamp_ms" }).notNull(),
  lastReview: integer("last_review", { mode: "timestamp_ms" }),
  stability: real("stability").notNull(),
  stabilityFast: real("stability_fast").notNull(),
  difficulty: real("difficulty").notNull(),
  reps: integer("reps").notNull(),
  lapses: integer("lapses").notNull(),
  learningStep: integer("learning_step").notNull(),
  scheduledDays: real("scheduled_days").notNull(),
  updatedAt,
}

/** Recall: whether the learner remembers the word. No row means they have never seen the card. */
export const userProgress = sqliteTable(
  "user_progress",
  progressColumns,
  (t) => [
    primaryKey({ columns: [t.userId, t.cardId] }),
    // "What is due for this learner?" is the query every study session starts with.
    index("user_progress_user_due_idx").on(t.userId, t.due),
    check("user_progress_state_check", oneOf(t.state, PROGRESS_STATES)),
    check(
      "user_progress_counts_check",
      sql`${t.reps} >= 0 and ${t.lapses} >= 0 and ${t.learningStep} >= 0`
    ),
  ]
)

/**
 * Strict and errors both, or neither; errors a JSON array. That each is a kind `spellingErrorSchema`
 * knows is checked by triggers in 0026_strict_spelling.sql: SQLite allows no subquery in a CHECK.
 */
function spellingCheck(t: {
  spellingStrict: AnySQLiteColumn
  spellingErrors: AnySQLiteColumn
}): SQL {
  const strict = t.spellingStrict
  const errors = t.spellingErrors
  // Every "is not null" is needed: a CHECK that comes out null passes.
  return sql`(${strict} is null and ${errors} is null) or (${strict} is not null and ${strict} in (0, 1) and ${errors} is not null and json_valid(${errors}) and json_type(${errors}) = 'array')`
}

/**
 * Spelling (#147): whether the learner writes the word exactly, a memory apart from recalling it.
 * Rated only by strict checks. No row means they have never spelled it strictly.
 */
export const spellingProgress = sqliteTable(
  "spelling_progress",
  progressColumns,
  (t) => [
    primaryKey({ columns: [t.userId, t.cardId] }),
    check("spelling_progress_state_check", oneOf(t.state, PROGRESS_STATES)),
    check(
      "spelling_progress_counts_check",
      sql`${t.reps} >= 0 and ${t.lapses} >= 0 and ${t.learningStep} >= 0`
    ),
  ]
)

/**
 * Core's review log: one row per review, never changed. `prior_*` is the card
 * before it, for undo and FSRS training (apps/api/README.md, "Review log").
 */
export const reviews = sqliteTable(
  "reviews",
  {
    /**
     * The client's UUID for the review, so a retried request records it once.
     * Unique per learner, not across them (#185): see the primary key.
     */
    id: text("id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cardId: text("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    /** How it went, in LingoBlack's terms: what the learner chose. */
    outcome: text("outcome", { enum: OUTCOMES }).notNull(),
    /** How the word was tested (#245). Reviews from before then were all typed. */
    exercise: text("exercise", { enum: EXERCISES })
      .notNull()
      .default("meaning-typed"),
    /** The FSRS rating the outcome became, 1 (forgot) to 4 (effortless). */
    rating: integer("rating").notNull(),
    /** When it happened, by the server's clock. */
    reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }).notNull(),
    /** Response time, capped by core's `capElapsedMs`. `null` when unknown. */
    durationMs: integer("duration_ms"),
    priorState: text("prior_state", { enum: PROGRESS_STATES }).notNull(),
    priorDue: integer("prior_due", { mode: "timestamp_ms" }).notNull(),
    /** `null` on a card's first review. */
    priorLastReview: integer("prior_last_review", { mode: "timestamp_ms" }),
    priorStability: real("prior_stability").notNull(),
    priorStabilityFast: real("prior_stability_fast").notNull(),
    priorDifficulty: real("prior_difficulty").notNull(),
    priorLearningStep: integer("prior_learning_step").notNull(),
    priorScheduledDays: real("prior_scheduled_days").notNull(),
    /**
     * How a recalled word typed in the learning language was spelled (#147), added by 0026:
     * whether it was checked strictly, and each kind of slip once. Both `null` when not checked.
     */
    spellingStrict: integer("spelling_strict", { mode: "boolean" }),
    spellingErrors: text("spelling_errors", { mode: "json" }).$type<
      readonly SpellingErrorData[]
    >(),
  },
  (t) => [
    // One learner's own ids: a client's id that matched another learner's
    // would otherwise drop the second review as already recorded.
    primaryKey({ columns: [t.userId, t.id] }),
    // "What did this learner study, and when?" in time order.
    index("reviews_user_reviewed_at_idx").on(t.userId, t.reviewedAt),
    check("reviews_outcome_check", oneOf(t.outcome, OUTCOMES)),
    check("reviews_exercise_check", oneOf(t.exercise, EXERCISES)),
    check("reviews_rating_check", sql`${t.rating} between 1 and 4`),
    check(
      "reviews_duration_check",
      sql`${t.durationMs} is null or ${t.durationMs} >= 0`
    ),
    check("reviews_prior_state_check", oneOf(t.priorState, PROGRESS_STATES)),
    check("reviews_spelling_check", spellingCheck(t)),
  ]
)

/**
 * Each quarter hour a learner reviewed in, so days of study never reads the log
 * (#182). A trigger in 0014_study_quarter_hours_trigger.sql fills it.
 */
export const studyQuarterHours = sqliteTable(
  "study_quarter_hours",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** `reviewed_at` in ms, divided by 900,000: the quarter hours since 1970. */
    quarterHour: integer("quarter_hour").notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.quarterHour] })]
)

/**
 * A beta tester's note (#243): what they wrote, the page, and in a session the
 * course and word. Gone with the learner, or after 30 days (`lib/cleanup.ts`).
 */
export const feedback = sqliteTable(
  "feedback",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    /** "How's it going?", or `null` when the tester skipped it. */
    mood: text("mood", { enum: MOODS }),
    /** The path the tester was on, such as `/study/spanish-starter`. */
    page: text("page").notNull(),
    // Plain ids, no foreign keys: a note about a word keeps saying which word
    // after that course is imported again or deleted.
    courseId: text("course_id"),
    cardId: text("card_id"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(now),
  },
  (t) => [
    // "What's new?" reads the newest first, and the cleanup deletes the oldest.
    index("feedback_created_at_idx").on(t.createdAt),
    index("feedback_user_id_idx").on(t.userId),
    check(
      "feedback_message_check",
      sql`length(${t.message}) between 1 and ${sql.raw(String(MAX_FEEDBACK_LENGTH))}`
    ),
    check(
      "feedback_mood_check",
      sql`${t.mood} is null or ${oneOf(t.mood, MOODS)}`
    ),
  ]
)

/**
 * A learner's Learning Settings (#249). No row means the defaults, so only a
 * learner who changed something has one. Gone with the learner.
 */
export const learnerSettings = sqliteTable(
  "learner_settings",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    newWordsPerDay: integer("new_words_per_day")
      .notNull()
      .default(DEFAULT_LEARNER_SETTINGS.newWordsPerDay),
    autoPlay: integer("auto_play", { mode: "boolean" })
      .notNull()
      .default(DEFAULT_LEARNER_SETTINGS.autoPlay),
    classroomMode: integer("classroom_mode", { mode: "boolean" })
      .notNull()
      .default(DEFAULT_LEARNER_SETTINGS.classroomMode),
    // Grading settings (#133), added by migration 0023.
    gradingMode: text("grading_mode", { enum: GRADING_MODE_CHOICES })
      .notNull()
      .default(DEFAULT_LEARNER_SETTINGS.gradingMode),
    desiredRetention: real("desired_retention")
      .notNull()
      .default(DEFAULT_LEARNER_SETTINGS.desiredRetention),
    showFsrsNames: integer("show_fsrs_names", { mode: "boolean" })
      .notNull()
      .default(DEFAULT_LEARNER_SETTINGS.showFsrsNames),
    /** Strict spelling's languages (#147), a JSON array of subtags, each checked by 0026's triggers. */
    strictSpelling: text("strict_spelling", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    updatedAt,
  },
  (t) => [
    check(
      "learner_settings_new_words_per_day_check",
      sql`${t.newWordsPerDay} in ${sql.raw(`(${NEW_WORDS_PER_DAY_CHOICES.join(", ")})`)}`
    ),
    check("learner_settings_auto_play_check", sql`${t.autoPlay} in (0, 1)`),
    check(
      "learner_settings_classroom_mode_check",
      sql`${t.classroomMode} in (0, 1)`
    ),
    check(
      "learner_settings_grading_mode_check",
      oneOf(t.gradingMode, GRADING_MODE_CHOICES)
    ),
    check(
      "learner_settings_desired_retention_check",
      sql`${t.desiredRetention} in ${sql.raw(`(${DESIRED_RETENTION_CHOICES.join(", ")})`)}`
    ),
    check(
      "learner_settings_show_fsrs_names_check",
      sql`${t.showFsrsNames} in (0, 1)`
    ),
    check(
      "learner_settings_strict_spelling_check",
      sql`json_valid(${t.strictSpelling}) and json_type(${t.strictSpelling}) = 'array'`
    ),
  ]
)

/**
 * Settings one learner changed for one course (#315). A `null` follows their
 * Learning Settings, and a course with none changed has no row.
 */
export const courseSettings = sqliteTable(
  "course_settings",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    newWordsPerDay: integer("new_words_per_day"),
    autoPlay: integer("auto_play", { mode: "boolean" }),
    desiredRetention: real("desired_retention"),
    updatedAt,
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.courseId] }),
    // The key starts with the learner, so deleting a course needs its own index.
    index("course_settings_course_idx").on(t.courseId),
    check(
      "course_settings_new_words_per_day_check",
      sql`${t.newWordsPerDay} is null or ${t.newWordsPerDay} in ${sql.raw(`(${NEW_WORDS_PER_DAY_CHOICES.join(", ")})`)}`
    ),
    check(
      "course_settings_auto_play_check",
      sql`${t.autoPlay} is null or ${t.autoPlay} in (0, 1)`
    ),
    check(
      "course_settings_desired_retention_check",
      sql`${t.desiredRetention} is null or ${t.desiredRetention} in ${sql.raw(`(${DESIRED_RETENTION_CHOICES.join(", ")})`)}`
    ),
  ]
)
