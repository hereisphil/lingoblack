import { DatabaseSync } from "node:sqlite"
import { languageTagSchema } from "@workspace/schemas/locale/language-tag"
import { beforeEach, describe, expect, it } from "vitest"

import { countRows, migratedDatabase, migrations } from "./test-database"

/**
 * The real migrations on in-memory SQLite: keys, cascades and CHECK constraints.
 * The rows are this file's own; `seed.test.ts` covers the seed.
 */

let db: DatabaseSync

beforeEach(() => {
  db = migratedDatabase()
  db.exec(`
    INSERT INTO users (id, name, email)
      VALUES ('usr_prototype_01', 'Phillip', 'learner@prototype.lingoblack.test');
    INSERT INTO courses (id, title, learning_language, answer_language)
      VALUES ('spanish-core-1000', 'Spanish Core 1000', 'es', 'en');
    INSERT INTO cards (id, course_id, position, term, part_of_speech, gender,
      answers, phonetic, example_text, example_translation)
      VALUES ('es-gato', 'spanish-core-1000', 1, 'gato', 'noun', 'masculine',
        '["cat"]', '/ˈɡato/', 'El gato duerme.', 'The cat sleeps.');
  `)
})

const progressRow = `
  INSERT INTO user_progress (user_id, card_id, state, due, last_review,
    stability, stability_fast, difficulty, reps, lapses, learning_step,
    scheduled_days)
  VALUES ('usr_prototype_01', 'es-gato', 'review', 1794700000000, 1794600000000,
    3.2, 0.4, 5.1, 2, 0, 0, 1.15)`

const count = (table: string): number => countRows(db, table)

describe("user_progress", () => {
  it("stores one row per learner and card", () => {
    db.exec(progressRow)

    expect(() => db.exec(progressRow)).toThrow(/UNIQUE constraint failed/)
  })

  it("keeps fractional FSRS-7 values", () => {
    db.exec(progressRow)

    expect(
      db
        .prepare("SELECT stability_fast, scheduled_days FROM user_progress")
        .get()
    ).toEqual({ stability_fast: 0.4, scheduled_days: 1.15 })
  })

  it("refuses a state core does not know", () => {
    expect(() =>
      db.exec(progressRow.replace("'review'", "'mastered'"))
    ).toThrow(/user_progress_state_check/)
  })

  it("refuses progress for a card that does not exist", () => {
    expect(() =>
      db.exec(progressRow.replace("'es-gato'", "'es-perro'"))
    ).toThrow(/FOREIGN KEY constraint failed/)
  })

  it("goes away with the learner", () => {
    db.exec(progressRow)
    db.exec("DELETE FROM users WHERE id = 'usr_prototype_01'")

    expect(count("user_progress")).toBe(0)
  })
})

describe("courses, cards and mnemonics", () => {
  it("deleting a course removes its cards and everyone's progress on them", () => {
    db.exec(progressRow)
    db.exec("DELETE FROM courses WHERE id = 'spanish-core-1000'")

    expect([count("cards"), count("user_progress")]).toEqual([0, 0])
  })

  it("keeps a mnemonic when its author leaves, without the author", () => {
    db.exec(`
      INSERT INTO mnemonics (id, card_id, author_id, content_locale, story)
        VALUES ('mn-1', 'es-gato', 'usr_prototype_01', 'en',
          '[{"kind":"plain","text":"A cat at a "},{"kind":"keyword","text":"gala"}]');
      DELETE FROM users WHERE id = 'usr_prototype_01';
    `)

    expect(db.prepare("SELECT id, author_id FROM mnemonics").get()).toEqual({
      id: "mn-1",
      author_id: null,
    })
  })

  it("refuses a picture with no description", () => {
    expect(() =>
      db.exec(`
        INSERT INTO mnemonics (id, card_id, content_locale, story, image_src)
          VALUES ('mn-2', 'es-gato', 'en', '[{"kind":"plain","text":"x"}]',
            '/mnemonics/gato.svg')`)
    ).toThrow(/mnemonics_image_check/)
  })

  it("refuses a card with no accepted answer", () => {
    expect(() =>
      db.exec(`
        INSERT INTO cards (id, course_id, position, term, part_of_speech,
          answers, phonetic, example_text, example_translation)
          VALUES ('es-casa', 'spanish-core-1000', 2, 'casa', 'noun', '[]',
            '/ˈkasa/', 'Mi casa.', 'My house.')`)
    ).toThrow(/cards_answers_check/)
  })

  it("keeps a picture of the meaning with its description (#248)", () => {
    db.exec(`
      UPDATE cards SET meaning_image_src = '/meaning-pictures/cat.svg',
        meaning_image_alt = 'A cat' WHERE id = 'es-gato'`)

    expect(
      db
        .prepare(
          "SELECT meaning_image_src AS src, meaning_image_alt AS alt FROM cards"
        )
        .get()
    ).toEqual({ src: "/meaning-pictures/cat.svg", alt: "A cat" })
  })

  it("refuses a meaning picture with no description, and a description with no picture", () => {
    expect(() =>
      db.exec(
        "UPDATE cards SET meaning_image_src = '/meaning-pictures/cat.svg' WHERE id = 'es-gato'"
      )
    ).toThrow(/cards_meaning_image_check/)
    expect(() =>
      db.exec(
        "UPDATE cards SET meaning_image_alt = 'A cat' WHERE id = 'es-gato'"
      )
    ).toThrow(/cards_meaning_image_check/)
  })

  it("adds meaning pictures without touching a card or anyone's progress on it (#248)", () => {
    // Every migration before 0019, a card with progress, then 0019 itself.
    const all = migrations()
    const at = all.findIndex((m) => m.name.startsWith("0019_meaning_image"))
    const old = new DatabaseSync(":memory:")
    old.exec("PRAGMA foreign_keys = ON")
    const run = (list: typeof all): void => {
      for (const m of list)
        for (const statement of m.statements) old.exec(statement)
    }
    run(all.slice(0, at))
    old.exec(`
      INSERT INTO users (id, name, email)
        VALUES ('usr_prototype_01', 'Phillip', 'learner@prototype.lingoblack.test');
      INSERT INTO courses (id, title, learning_language, answer_language)
        VALUES ('spanish-core-1000', 'Spanish Core 1000', 'es', 'en');
      INSERT INTO cards (id, course_id, position, term, part_of_speech,
        answers, phonetic, example_text, example_translation)
        VALUES ('es-gato', 'spanish-core-1000', 1, 'gato', 'noun', '["cat"]',
          '/ˈɡato/', 'El gato duerme.', 'The cat sleeps.');
    `)
    old.exec(progressRow)
    const progress = old.prepare("SELECT * FROM user_progress").all()

    run(all.slice(at, at + 1))

    expect(old.prepare("SELECT * FROM user_progress").all()).toEqual(progress)
    expect(
      old
        .prepare(
          "SELECT term, meaning_image_src AS src, meaning_image_alt AS alt FROM cards"
        )
        .all()
    ).toEqual([{ term: "gato", src: null, alt: null }])
  })

  it("refuses two cards in the same place in a course", () => {
    expect(() =>
      db.exec(`
        INSERT INTO cards (id, course_id, position, term, part_of_speech,
          answers, phonetic, example_text, example_translation)
          VALUES ('es-perro', 'spanish-core-1000', 1, 'perro', 'noun', '["dog"]',
            '/ˈpero/', 'El perro.', 'The dog.')`)
    ).toThrow(/UNIQUE constraint failed: cards.course_id, cards.position/)
  })
})

describe("course catalog details", () => {
  const details = {
    description: "'Everyday Spanish words.'",
    source: "'Written for LingoBlack'",
    license: "'CC BY-SA 4.0'",
  }
  type Detail = keyof typeof details

  /** A new course with `details`, published unless `publishedAt` is NULL. */
  const insertCourse = (
    values: Partial<Record<Detail, string>> = {},
    publishedAt = "1794700000000"
  ): string => {
    const row = { ...details, ...values }
    return `
      INSERT INTO courses (id, title, learning_language, answer_language,
        description, source, license, published_at)
      VALUES ('c2', 'Course', 'es', 'en', ${row.description}, ${row.source},
        ${row.license}, ${publishedAt})`
  }

  it("lets a draft leave every detail empty", () => {
    db.exec(
      insertCourse(
        { description: "NULL", source: "NULL", license: "NULL" },
        "NULL"
      )
    )

    expect(count("courses")).toBe(2)
  })

  it("publishes a course that has every detail", () => {
    db.exec(insertCourse())

    expect(
      db.prepare("SELECT published_at FROM courses WHERE id = 'c2'").get()
    ).toEqual({ published_at: 1794700000000 })
  })

  it.each(["description", "source", "license"] as const)(
    "refuses to publish a course with no %s, or a blank one",
    (detail) => {
      for (const value of ["NULL", "''", "'   '"]) {
        expect(() => db.exec(insertCourse({ [detail]: value }))).toThrow(
          "courses_published_check"
        )
      }
    }
  )

  it("refuses to publish a draft that is missing a detail", () => {
    db.exec(insertCourse({ license: "NULL" }, "NULL"))

    expect(() =>
      db.exec("UPDATE courses SET published_at = 1794700000000 WHERE id = 'c2'")
    ).toThrow("courses_published_check")
  })

  it("refuses to clear a detail of a published course", () => {
    db.exec(insertCourse())

    expect(() =>
      db.exec("UPDATE courses SET source = NULL WHERE id = 'c2'")
    ).toThrow("courses_published_check")
  })

  it("lets a course go back to a draft", () => {
    db.exec(insertCourse())
    db.exec("UPDATE courses SET published_at = NULL WHERE id = 'c2'")
    db.exec("UPDATE courses SET license = NULL WHERE id = 'c2'")

    expect(
      db.prepare("SELECT license FROM courses WHERE id = 'c2'").get()
    ).toEqual({ license: null })
  })
})

describe("enrollments", () => {
  const enrollmentRow = `
    INSERT INTO enrollments (user_id, course_id)
    VALUES ('usr_prototype_01', 'spanish-core-1000')`

  it("adds a course to a learner's dashboard once", () => {
    db.exec(enrollmentRow)

    expect(() => db.exec(enrollmentRow)).toThrow(
      /UNIQUE constraint failed: enrollments.user_id, enrollments.course_id/
    )
  })

  it("records when the course was added", () => {
    db.exec(enrollmentRow)

    const row = db.prepare("SELECT added_at FROM enrollments").get()
    expect(Number(row?.added_at)).toBeGreaterThan(Date.UTC(2026, 0, 1))
  })

  it("refuses a course that does not exist", () => {
    expect(() =>
      db.exec(enrollmentRow.replace("'spanish-core-1000'", "'klingon'"))
    ).toThrow(/FOREIGN KEY constraint failed/)
  })

  it("removing a course from the dashboard keeps the learner's progress", () => {
    db.exec(enrollmentRow)
    db.exec(progressRow)
    db.exec("DELETE FROM enrollments")

    expect(count("user_progress")).toBe(1)
  })

  it("goes away with the learner, and with the course", () => {
    db.exec(enrollmentRow)
    db.exec("DELETE FROM users WHERE id = 'usr_prototype_01'")
    expect(count("enrollments")).toBe(0)

    db.exec(`
      INSERT INTO users (id, name, email)
        VALUES ('usr_prototype_01', 'Phillip', 'learner@prototype.lingoblack.test')`)
    db.exec(enrollmentRow)
    db.exec("DELETE FROM courses WHERE id = 'spanish-core-1000'")
    expect(count("enrollments")).toBe(0)
  })
})

describe("reviews", () => {
  const reviewRow = `
    INSERT INTO reviews (id, user_id, card_id, outcome, rating, reviewed_at,
      duration_ms, prior_state, prior_due, prior_last_review, prior_stability,
      prior_stability_fast, prior_difficulty, prior_learning_step,
      prior_scheduled_days)
    VALUES ('0b7e2a52-6c1f-4d0e-9a57-3f8a1c2d4e5f', 'usr_prototype_01',
      'es-gato', 'got_it', 3, 1794700000000, 4200, 'new', 1794700000000, NULL,
      0, 0, 0, 0, 0)`

  it("records a learner's review once, by its id", () => {
    db.exec(reviewRow)

    expect(() => db.exec(reviewRow)).toThrow(
      /UNIQUE constraint failed: reviews.user_id, reviews.id/
    )
  })

  it("lets two learners use the same review id (#185)", () => {
    db.exec(`INSERT INTO users (id, name, email)
      VALUES ('usr_other', 'Bea', 'bea@prototype.lingoblack.test')`)
    db.exec(reviewRow)
    db.exec(reviewRow.replace("'usr_prototype_01'", "'usr_other'"))

    expect(count("reviews")).toBe(2)
  })

  it("keeps every review saved before the key took the learner (#185)", () => {
    // Every migration before 0015, a saved review, then 0015 itself.
    const all = migrations()
    const at = all.findIndex((m) => m.name.startsWith("0015_"))
    const old = new DatabaseSync(":memory:")
    old.exec("PRAGMA foreign_keys = ON")
    const run = (list: typeof all): void => {
      for (const m of list)
        for (const statement of m.statements) old.exec(statement)
    }
    run(all.slice(0, at))
    old.exec(`
      INSERT INTO users (id, name, email)
        VALUES ('usr_prototype_01', 'Phillip', 'learner@prototype.lingoblack.test');
      INSERT INTO courses (id, title, learning_language, answer_language)
        VALUES ('spanish-core-1000', 'Spanish Core 1000', 'es', 'en');
      INSERT INTO cards (id, course_id, position, term, part_of_speech,
        answers, phonetic, example_text, example_translation)
        VALUES ('es-gato', 'spanish-core-1000', 1, 'gato', 'noun', '["cat"]',
          '/ˈɡato/', 'El gato duerme.', 'The cat sleeps.');
    `)
    old.exec(reviewRow)
    const before = old.prepare("SELECT * FROM reviews").all()

    run(all.slice(at, at + 1))

    expect(old.prepare("SELECT * FROM reviews").all()).toEqual(before)
    // The trigger came back with the table: a new review still counts.
    old.exec(
      reviewRow
        .replace("0b7e2a52", "1c8f3b63")
        .replace(/1794700000000/g, "1794800000000")
    )
    expect(
      old
        .prepare("SELECT quarter_hour FROM study_quarter_hours ORDER BY 1")
        .all()
    ).toEqual([{ quarter_hour: 1994111 }, { quarter_hour: 1994222 }])
  })

  it("marks every review saved before #245 meaning-typed, and keeps the trigger", () => {
    // Every migration before 0018, a saved review, then 0018 itself.
    const all = migrations()
    const at = all.findIndex((m) => m.name.startsWith("0018_review_exercise"))
    const old = new DatabaseSync(":memory:")
    old.exec("PRAGMA foreign_keys = ON")
    const run = (list: typeof all): void => {
      for (const m of list)
        for (const statement of m.statements) old.exec(statement)
    }
    run(all.slice(0, at))
    old.exec(`
      INSERT INTO users (id, name, email)
        VALUES ('usr_prototype_01', 'Phillip', 'learner@prototype.lingoblack.test');
      INSERT INTO courses (id, title, learning_language, answer_language)
        VALUES ('spanish-core-1000', 'Spanish Core 1000', 'es', 'en');
      INSERT INTO cards (id, course_id, position, term, part_of_speech,
        answers, phonetic, example_text, example_translation)
        VALUES ('es-gato', 'spanish-core-1000', 1, 'gato', 'noun', '["cat"]',
          '/ˈɡato/', 'El gato duerme.', 'The cat sleeps.');
    `)
    old.exec(reviewRow)

    run(all.slice(at, at + 1))

    expect(old.prepare("SELECT id, exercise FROM reviews").all()).toEqual([
      { id: "0b7e2a52-6c1f-4d0e-9a57-3f8a1c2d4e5f", exercise: "meaning-typed" },
    ])
    old.exec(
      reviewRow
        .replace("0b7e2a52", "1c8f3b63")
        .replace(/1794700000000/g, "1794800000000")
    )
    expect(
      old
        .prepare("SELECT quarter_hour FROM study_quarter_hours ORDER BY 1")
        .all()
    ).toEqual([{ quarter_hour: 1994111 }, { quarter_hour: 1994222 }])
  })

  it("carries each review's exercise over to the choice exercises' CHECK (#137), and keeps the trigger", () => {
    const all = migrations()
    const at = all.findIndex((m) =>
      m.name.startsWith("0027_review_choice_exercises")
    )
    const old = new DatabaseSync(":memory:")
    old.exec("PRAGMA foreign_keys = ON")
    const run = (list: typeof all): void => {
      for (const m of list)
        for (const statement of m.statements) old.exec(statement)
    }
    run(all.slice(0, at))
    old.exec(`
      INSERT INTO users (id, name, email)
        VALUES ('usr_prototype_01', 'Phillip', 'learner@prototype.lingoblack.test');
      INSERT INTO courses (id, title, learning_language, answer_language)
        VALUES ('spanish-core-1000', 'Spanish Core 1000', 'es', 'en');
      INSERT INTO cards (id, course_id, position, term, part_of_speech,
        answers, phonetic, example_text, example_translation)
        VALUES ('es-gato', 'spanish-core-1000', 1, 'gato', 'noun', '["cat"]',
          '/ˈɡato/', 'El gato duerme.', 'The cat sleeps.');
    `)
    const withExercise = (id: string, exercise: string): string =>
      reviewRow
        .replace("0b7e2a52", id)
        .replace(/1794700000000/g, `179470${id.slice(0, 1)}000000`)
        .replace("prior_scheduled_days)", "prior_scheduled_days, exercise)")
        .replace(/0, 0, 0, 0, 0\)$/, `0, 0, 0, 0, 0, '${exercise}')`)
    old.exec(withExercise("1a000000", "listening-flip"))
    old.exec(withExercise("2a000000", "picture-flip"))

    run(all.slice(at, at + 1))

    expect(
      old.prepare("SELECT id, exercise FROM reviews ORDER BY id").all()
    ).toEqual([
      {
        id: "1a000000-6c1f-4d0e-9a57-3f8a1c2d4e5f",
        exercise: "listening-flip",
      },
      { id: "2a000000-6c1f-4d0e-9a57-3f8a1c2d4e5f", exercise: "picture-flip" },
    ])
    old.exec(withExercise("3a000000", "term-choice"))
    expect(() => {
      old.exec(withExercise("4a000000", "speed-review"))
    }).toThrow(/reviews_exercise_check/)
    expect(
      old.prepare("SELECT count(*) AS n FROM study_quarter_hours").get()
    ).toEqual({ n: 3 })
  })

  it("keeps how each word was tested (#245, #137)", () => {
    for (const [i, exercise] of [
      "meaning-typed",
      "listening-flip",
      "term-typed",
      "picture-flip",
      "meaning-choice",
      "term-choice",
    ].entries()) {
      db.exec(
        reviewRow
          .replace("0b7e2a52", `0000000${String(i)}`)
          .replace("prior_scheduled_days)", "prior_scheduled_days, exercise)")
          .replace(/0, 0, 0, 0, 0\)$/, `0, 0, 0, 0, 0, '${exercise}')`)
      )
    }

    expect(
      db.prepare("SELECT exercise FROM reviews ORDER BY id").all()
    ).toEqual([
      { exercise: "meaning-typed" },
      { exercise: "listening-flip" },
      { exercise: "term-typed" },
      { exercise: "picture-flip" },
      { exercise: "meaning-choice" },
      { exercise: "term-choice" },
    ])
  })

  it("refuses an exercise core does not know", () => {
    expect(() =>
      db.exec(
        reviewRow
          .replace("prior_scheduled_days)", "prior_scheduled_days, exercise)")
          .replace(/0, 0, 0, 0, 0\)$/, "0, 0, 0, 0, 0, 'speed-review')")
      )
    ).toThrow(/reviews_exercise_check/)
  })

  it("keeps many reviews of one card", () => {
    db.exec(reviewRow)
    db.exec(reviewRow.replace("0b7e2a52", "1c8f3b63"))

    expect(count("reviews")).toBe(2)
  })

  it.each([
    ["an outcome core does not know", "'got_it'", "'good'", /outcome_check/],
    ["a rating outside 1 to 4", "'got_it', 3", "'got_it', 5", /rating_check/],
    ["a negative response time", "4200", "-1", /duration_check/],
    ["a state core does not know", "'new'", "'fresh'", /prior_state_check/],
  ])("refuses %s", (_name, from, to, error) => {
    expect(() => db.exec(reviewRow.replace(from, to))).toThrow(error)
  })

  it("allows a word the learner already knew, rated like Easy (#158)", () => {
    db.exec(reviewRow.replace("'got_it', 3", "'known', 4"))

    expect(count("reviews")).toBe(1)
  })

  it("allows an unknown response time", () => {
    db.exec(reviewRow.replace("4200", "NULL"))

    expect(count("reviews")).toBe(1)
  })

  it("goes away with the learner, and with the card", () => {
    db.exec(reviewRow)
    db.exec(reviewRow.replace("0b7e2a52", "1c8f3b63"))

    db.exec("DELETE FROM cards WHERE id = 'es-gato'")
    expect(count("reviews")).toBe(0)

    db.exec(`
      INSERT INTO cards (id, course_id, position, term, part_of_speech,
        answers, phonetic, example_text, example_translation)
        VALUES ('es-gato', 'spanish-core-1000', 1, 'gato', 'noun', '["cat"]',
          '/ˈɡato/', 'El gato duerme.', 'The cat sleeps.')`)
    db.exec(reviewRow)
    db.exec("DELETE FROM users WHERE id = 'usr_prototype_01'")
    expect(count("reviews")).toBe(0)
  })
})

describe("study_quarter_hours (#182)", () => {
  // 1794700000000 ms is quarter hour 1994111 (integer division by 900,000).
  const review = (id: string, at: number): string => `
    INSERT INTO reviews (id, user_id, card_id, outcome, rating, reviewed_at,
      duration_ms, prior_state, prior_due, prior_last_review, prior_stability,
      prior_stability_fast, prior_difficulty, prior_learning_step,
      prior_scheduled_days)
    VALUES ('${id}', 'usr_prototype_01', 'es-gato', 'got_it', 3, ${String(at)},
      4200, 'review', ${String(at)}, NULL, 1, 1, 5, 0, 1)`
  const quarterHours = (): unknown[] =>
    db
      .prepare("SELECT quarter_hour FROM study_quarter_hours ORDER BY 1")
      .all()
      .map((row) => row.quarter_hour)

  it("gets a row for each quarter hour a review lands in, once", () => {
    db.exec(review("a", 1794700000000))
    db.exec(review("b", 1794700000000 + 60_000))
    db.exec(review("c", 1794700000000 + 15 * 60_000))

    expect(quarterHours()).toEqual([1994111, 1994112])
  })

  it("keeps the quarter hours when a card goes, and drops them with the learner", () => {
    db.exec(review("a", 1794700000000))

    db.exec("DELETE FROM cards WHERE id = 'es-gato'")
    expect(quarterHours()).toEqual([1994111])

    db.exec("DELETE FROM users WHERE id = 'usr_prototype_01'")
    expect(quarterHours()).toEqual([])
  })

  it("fills in reviews saved before the trigger existed", () => {
    // The backfill is 0014's second statement. Rerun it on a log the trigger
    // never saw, then it must match what the trigger would have written.
    db.exec(review("a", 1794700000000))
    db.exec(review("b", 1794700000000 + 15 * 60_000))
    db.exec("DELETE FROM study_quarter_hours")

    const backfill = migrations()
      .find((m) => m.name === "0014_study_quarter_hours_trigger.sql")
      ?.statements.at(-1)
    db.exec(backfill ?? "")

    expect(quarterHours()).toEqual([1994111, 1994112])
  })
})

describe("invites", () => {
  const invite = (hash: string): void => {
    db.exec(`INSERT INTO invites (code_hash) VALUES ('${hash}')`)
  }

  it("keeps each code's hash once", () => {
    invite("aa")

    expect(() => invite("aa")).toThrow(/UNIQUE constraint failed/)
  })

  it("records when it was made and starts unclaimed", () => {
    invite("aa")

    expect(
      db
        .prepare(
          "SELECT created_at > 0 AS made, claimed_by, claimed_at, revoked_at FROM invites"
        )
        .get()
    ).toEqual({ made: 1, claimed_by: null, claimed_at: null, revoked_at: null })
  })

  it("keeps codes used before 0028 used, with no account waiting on one", () => {
    const all = migrations()
    const at = all.findIndex((m) => m.name.startsWith("0028_invite_tries"))
    const old = new DatabaseSync(":memory:")
    old.exec("PRAGMA foreign_keys = ON")
    const run = (part: typeof all): void => {
      for (const m of part) for (const sql of m.statements) old.exec(sql)
    }
    run(all.slice(0, at))
    old.exec(
      "INSERT INTO users (id, name, email) VALUES ('usr_ana', 'Ana', 'ana@lingoblack.test')"
    )
    old.exec(
      "INSERT INTO invites (code_hash, claimed_by, claimed_at) VALUES ('aa', 'usr_ana', 1), ('bb', NULL, NULL)"
    )

    run(all.slice(at))

    expect(
      old
        .prepare(
          "SELECT code_hash, claimed_by, claimed_at, tries FROM invites ORDER BY code_hash"
        )
        .all()
    ).toEqual([
      { code_hash: "aa", claimed_by: "usr_ana", claimed_at: 1, tries: 0 },
      { code_hash: "bb", claimed_by: null, claimed_at: null, tries: 0 },
    ])
    expect(old.prepare("SELECT pending_invite FROM users").get()).toEqual({
      pending_invite: null,
    })
  })

  it("refuses an account without the time it was claimed", () => {
    expect(() =>
      db.exec(
        "INSERT INTO invites (code_hash, claimed_by) VALUES ('aa', 'usr_prototype_01')"
      )
    ).toThrow(/invites_claimed_check/)
  })

  it("refuses an account that does not exist", () => {
    expect(() =>
      db.exec(
        "INSERT INTO invites (code_hash, claimed_by, claimed_at) VALUES ('aa', 'usr_nobody', 1)"
      )
    ).toThrow(/FOREIGN KEY constraint failed/)
  })

  it("stays used when its account is deleted", () => {
    db.exec(
      "INSERT INTO invites (code_hash, claimed_by, claimed_at) VALUES ('aa', 'usr_prototype_01', 1)"
    )
    db.exec("DELETE FROM users")

    expect(
      db.prepare("SELECT claimed_by, claimed_at FROM invites").get()
    ).toEqual({ claimed_by: null, claimed_at: 1 })
  })
})

describe("language columns", () => {
  // Every column that holds a language, and a row that sets it.
  const columns = [
    {
      column: "users.ui_locale",
      insert: (tag: string) => `
        INSERT INTO users (id, name, email, ui_locale)
          VALUES ('usr_2', 'Ana', 'ana@lingoblack.test', ${tag})`,
      update: (tag: string) =>
        `UPDATE users SET ui_locale = ${tag} WHERE id = 'usr_prototype_01'`,
    },
    {
      column: "courses.learning_language",
      insert: (tag: string) => `
        INSERT INTO courses (id, title, learning_language, answer_language)
          VALUES ('c2', 'Course', ${tag}, 'en')`,
      update: (tag: string) => `UPDATE courses SET learning_language = ${tag}`,
    },
    {
      column: "courses.answer_language",
      insert: (tag: string) => `
        INSERT INTO courses (id, title, learning_language, answer_language)
          VALUES ('c2', 'Course', 'es', ${tag})`,
      update: (tag: string) => `UPDATE courses SET answer_language = ${tag}`,
    },
    {
      column: "mnemonics.content_locale",
      insert: (tag: string) => `
        INSERT INTO mnemonics (id, card_id, content_locale, story)
          VALUES ('mn-2', 'es-gato', ${tag}, '[{"kind":"plain","text":"x"}]')`,
      update: (tag: string) => `
        INSERT INTO mnemonics (id, card_id, content_locale, story)
          VALUES ('mn-3', 'es-gato', 'en', '[{"kind":"plain","text":"x"}]');
        UPDATE mnemonics SET content_locale = ${tag}`,
    },
  ]

  const valid = ["es", "en", "pt-BR", "es-419", "zh-Hant", "zh-Hant-TW", "yue"]
  const invalid = [
    "",
    "ES",
    "Es",
    "english",
    "pt-br",
    "pt_BR",
    "en-",
    "en--US",
    "e",
    "es ",
  ]

  it("uses the same rule as languageTagSchema for every sample", () => {
    // The database and the schemas must agree, or a row could be stored
    // that the API cannot send.
    expect(
      valid.filter((tag) => !languageTagSchema.safeParse(tag).success)
    ).toEqual([])
    expect(
      invalid.filter((tag) => languageTagSchema.safeParse(tag).success)
    ).toEqual([])
  })

  describe.each(columns)("$column", ({ column, insert, update }) => {
    const rule = `${column.replace(".", "_")}_check`

    it.each(valid)("accepts %j", (tag) => {
      expect(() => db.exec(insert(`'${tag}'`))).not.toThrow()
      expect(() => db.exec(update(`'${tag}'`))).not.toThrow()
    })

    it.each(invalid)("refuses %j on insert and on update", (tag) => {
      expect(() => db.exec(insert(`'${tag}'`))).toThrow(rule)
      expect(() => db.exec(update(`'${tag}'`))).toThrow(rule)
    })
  })

  it("are never one unqualified `language` column, and all are checked", () => {
    const languageColumns = db
      .prepare(
        `SELECT m.name AS tableName, p.name AS columnName
         FROM sqlite_master m, pragma_table_info(m.name) p
         WHERE m.type = 'table'
           AND (p.name LIKE '%language%' OR p.name LIKE '%locale%' OR p.name = 'lang')
         ORDER BY 1, 2`
      )
      .all()
      .map((row) => `${String(row.tableName)}.${String(row.columnName)}`)
    const triggers = new Set(
      db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'")
        .all()
        .map((row) => String(row.name))
    )

    // A new language column must say what its language is about, and be
    // added to this test and to a trigger migration like 0002.
    expect(languageColumns).toEqual(columns.map(({ column }) => column).sort())
    for (const column of languageColumns) {
      const rule = `${column.replace(".", "_")}_check`
      expect(triggers).toContain(`${rule}_insert`)
      expect(triggers).toContain(`${rule}_update`)
    }
  })
})

describe("request_counts (#185)", () => {
  it("takes LingoBlack's counts from rate_limits and leaves Better Auth's", () => {
    const all = migrations()
    const at = all.findIndex((m) => m.name.startsWith("0016_"))
    const old = new DatabaseSync(":memory:")
    const run = (list: typeof all): void => {
      for (const m of list) {
        for (const statement of m.statements) old.exec(statement)
      }
    }
    run(all.slice(0, at))
    old.exec(`
      INSERT INTO rate_limits (id, key, count, last_request) VALUES
        ('a', 'lingoblack|reviews-daily|learner:usr_1', 40, 1794700000000),
        ('b', '203.0.113.7/sign-in/email', 2, 1794700000000)`)

    run(all.slice(at, at + 1))

    expect(old.prepare("SELECT * FROM request_counts").all()).toEqual([
      {
        key: "lingoblack|reviews-daily|learner:usr_1",
        count: 40,
        window_start: 1794700000000,
      },
    ])
    expect(old.prepare("SELECT key FROM rate_limits").all()).toEqual([
      { key: "203.0.113.7/sign-in/email" },
    ])
  })
})

describe("feedback (#243)", () => {
  const note = (message: string, mood = "null"): string => `
    INSERT INTO feedback (id, user_id, message, mood, page)
    VALUES ('fb_${message.length}', 'usr_prototype_01', '${message}', ${mood}, '/dashboard')`

  it("keeps a note with or without a mood", () => {
    db.exec(note("Love it", "'happy'"))
    db.exec(note("Hi"))

    expect(count("feedback")).toBe(2)
  })

  it("refuses an empty message and one over 2,000 characters", () => {
    expect(() => db.exec(note(""))).toThrow(/feedback_message_check/)
    expect(() => db.exec(note("x".repeat(2_001)))).toThrow(
      /feedback_message_check/
    )
  })

  it("refuses a mood the schema does not know", () => {
    expect(() => db.exec(note("Hm", "'angry'"))).toThrow(/feedback_mood_check/)
  })

  it("goes with the learner", () => {
    db.exec(note("Hi"))
    db.exec("DELETE FROM users")

    expect(count("feedback")).toBe(0)
  })
})

describe("learner_settings (#249)", () => {
  const settings = (newWords: number, autoPlay = 1): string => `
    INSERT INTO learner_settings (user_id, new_words_per_day, auto_play)
    VALUES ('usr_prototype_01', ${String(newWords)}, ${String(autoPlay)})`

  it("defaults to 10 new words a day with words playing on their own", () => {
    db.exec(
      "INSERT INTO learner_settings (user_id) VALUES ('usr_prototype_01')"
    )

    expect(
      db
        .prepare("SELECT new_words_per_day, auto_play FROM learner_settings")
        .get()
    ).toEqual({ new_words_per_day: 10, auto_play: 1 })
  })

  it("keeps one row per learner", () => {
    db.exec(settings(5))

    expect(() => db.exec(settings(15))).toThrow(/UNIQUE constraint failed/)
  })

  it.each([0, 7, 12, 25])("refuses %i new words a day", (newWords) => {
    expect(() => db.exec(settings(newWords))).toThrow(
      /learner_settings_new_words_per_day_check/
    )
  })

  it("refuses an auto-play that is not 0 or 1", () => {
    expect(() => db.exec(settings(10, 2))).toThrow(
      /learner_settings_auto_play_check/
    )
  })

  it("defaults to assistive grading at 90% retention, without FSRS names (#133)", () => {
    db.exec(settings(10))

    expect(
      db
        .prepare(
          "SELECT grading_mode, desired_retention, show_fsrs_names FROM learner_settings"
        )
        .get()
    ).toEqual({
      grading_mode: "assistive",
      desired_retention: 0.9,
      show_fsrs_names: 0,
    })
  })

  it.each([
    ["grading_mode", "'anki'", /learner_settings_grading_mode_check/],
    ["desired_retention", "0.8", /learner_settings_desired_retention_check/],
    ["desired_retention", "90", /learner_settings_desired_retention_check/],
    ["show_fsrs_names", "2", /learner_settings_show_fsrs_names_check/],
  ])("refuses %s %s", (column, value, check) => {
    expect(() =>
      db.exec(
        `INSERT INTO learner_settings (user_id, ${column}) VALUES ('usr_prototype_01', ${value})`
      )
    ).toThrow(check)
  })

  it("goes with the learner", () => {
    db.exec(settings(20, 0))
    db.exec("DELETE FROM users")

    expect(count("learner_settings")).toBe(0)
  })

  it("starts Classroom mode off, and refuses anything but 0 or 1 (#134)", () => {
    db.exec(settings(10))
    expect(
      db.prepare("SELECT classroom_mode FROM learner_settings").get()
    ).toEqual({ classroom_mode: 0 })

    expect(() =>
      db.exec("UPDATE learner_settings SET classroom_mode = 2")
    ).toThrow(/learner_settings_classroom_mode_check/)
  })

  it("adds Classroom mode off to settings saved before it, keeping them (#134)", () => {
    const all = migrations()
    const at = all.findIndex((m) =>
      m.name.startsWith("0022_learner_classroom_mode")
    )
    const old = new DatabaseSync(":memory:")
    old.exec("PRAGMA foreign_keys = ON")
    const run = (list: typeof all): void => {
      for (const m of list)
        for (const statement of m.statements) old.exec(statement)
    }
    run(all.slice(0, at))
    old.exec(`
      INSERT INTO users (id, name, email)
        VALUES ('usr_prototype_01', 'Phillip', 'learner@prototype.lingoblack.test');
      INSERT INTO learner_settings (user_id, new_words_per_day, auto_play, updated_at)
        VALUES ('usr_prototype_01', 15, 0, 1794600000000);
    `)

    run(all.slice(at, at + 1))

    expect(old.prepare("SELECT * FROM learner_settings").all()).toEqual([
      {
        user_id: "usr_prototype_01",
        new_words_per_day: 15,
        auto_play: 0,
        updated_at: 1794600000000,
        classroom_mode: 0,
      },
    ])
  })

  it("adds the grading defaults to settings saved before them, keeping them (#133)", () => {
    const all = migrations()
    const at = all.findIndex((m) => m.name.startsWith("0023_grading_settings"))
    const old = new DatabaseSync(":memory:")
    old.exec("PRAGMA foreign_keys = ON")
    const run = (list: typeof all): void => {
      for (const m of list)
        for (const statement of m.statements) old.exec(statement)
    }
    run(all.slice(0, at))
    old.exec(`
      INSERT INTO users (id, name, email)
        VALUES ('usr_prototype_01', 'Phillip', 'learner@prototype.lingoblack.test');
      INSERT INTO learner_settings (user_id, new_words_per_day, auto_play, classroom_mode, updated_at)
        VALUES ('usr_prototype_01', 15, 0, 1, 1794600000000);
    `)
    run(all.slice(at, at + 1))

    expect(old.prepare("SELECT * FROM learner_settings").all()).toEqual([
      {
        user_id: "usr_prototype_01",
        new_words_per_day: 15,
        auto_play: 0,
        classroom_mode: 1,
        updated_at: 1794600000000,
        grading_mode: "assistive",
        desired_retention: 0.9,
        show_fsrs_names: 0,
      },
    ])
  })
})

describe("strict spelling (#147)", () => {
  const reviewRow = (spelling: string): string => `
    INSERT INTO reviews (id, user_id, card_id, outcome, rating, reviewed_at,
      duration_ms, prior_state, prior_due, prior_last_review, prior_stability,
      prior_stability_fast, prior_difficulty, prior_learning_step,
      prior_scheduled_days, spelling_strict, spelling_errors)
    VALUES ('0b7e2a52-6c1f-4d0e-9a57-3f8a1c2d4e5f', 'usr_prototype_01',
      'es-gato', 'got_it', 3, 1794700000000, 4200, 'new', 1794700000000, NULL,
      0, 0, 0, 0, 0, ${spelling})`

  it("logs a spelling check, or none", () => {
    db.exec(reviewRow(`1, '["accent","case"]'`))
    db.exec(
      reviewRow("NULL, NULL").replace(
        "0b7e2a52-6c1f-4d0e-9a57-3f8a1c2d4e5f",
        "1c8f3b63-7d20-4e1f-8b68-4a9b2d3e5f60"
      )
    )
    expect(
      db
        .prepare(
          "SELECT spelling_strict, spelling_errors FROM reviews ORDER BY id"
        )
        .all()
        .map((row) => ({ ...row }))
    ).toEqual([
      { spelling_strict: 1, spelling_errors: '["accent","case"]' },
      { spelling_strict: null, spelling_errors: null },
    ])
  })

  it.each([
    ["1, NULL", /reviews_spelling_check/],
    [`NULL, '[]'`, /reviews_spelling_check/],
    [`2, '[]'`, /reviews_spelling_check/],
    [`1, '{}'`, /reviews_spelling_check/],
    [`1, 'accent'`, /reviews_spelling_check|malformed JSON/],
    [`1, '["capitals"]'`, /reviews_spelling_errors_check/],
  ])("refuses spelling %s", (spelling, error) => {
    expect(() => db.exec(reviewRow(spelling))).toThrow(error)
  })

  it("refuses a slip kind core doesn't know on update too", () => {
    db.exec(reviewRow(`0, '[]'`))
    expect(() =>
      db.exec(`UPDATE reviews SET spelling_errors = '["typo"]'`)
    ).toThrow(/reviews_spelling_errors_check/)
  })

  it("keeps a list of language subtags as the strict languages", () => {
    db.exec(
      "INSERT INTO learner_settings (user_id) VALUES ('usr_prototype_01')"
    )
    expect(
      db.prepare("SELECT strict_spelling FROM learner_settings").get()
    ).toEqual({ strict_spelling: "[]" })
    db.exec(`UPDATE learner_settings SET strict_spelling = '["es","haw"]'`)

    for (const bad of [`'["es-419"]'`, `'["ES"]'`, `'[1]'`, `'"es"'`]) {
      expect(() =>
        db.exec(`UPDATE learner_settings SET strict_spelling = ${bad}`)
      ).toThrow(/learner_settings_strict_spelling/)
    }
  })

  it("lets capitals matter on every card unless one says not", () => {
    expect(db.prepare("SELECT ignore_case FROM cards").get()).toEqual({
      ignore_case: 0,
    })
    expect(() => db.exec("UPDATE cards SET ignore_case = 2")).toThrow(
      /cards_ignore_case_check/
    )
  })

  it("keeps a spelling track per learner and card, gone with the card", () => {
    const track = `
      INSERT INTO spelling_progress (user_id, card_id, state, due, last_review,
        stability, stability_fast, difficulty, reps, lapses, learning_step,
        scheduled_days)
      VALUES ('usr_prototype_01', 'es-gato', 'review', 1794700000000,
        1794600000000, 3.2, 0.4, 5.1, 2, 0, 0, 1.15)`
    db.exec(track)
    expect(() => db.exec(track)).toThrow(/UNIQUE constraint failed/)
    expect(() =>
      db.exec("UPDATE spelling_progress SET state = 'mastered'")
    ).toThrow(/spelling_progress_state_check/)

    db.exec("DELETE FROM cards")
    expect(count("spelling_progress")).toBe(0)
  })

  it("adds strict spelling off to what was saved before it, keeping it", () => {
    const all = migrations()
    const at = all.findIndex((m) => m.name.startsWith("0026_strict_spelling"))
    const old = new DatabaseSync(":memory:")
    old.exec("PRAGMA foreign_keys = ON")
    const run = (list: typeof all): void => {
      for (const m of list)
        for (const statement of m.statements) old.exec(statement)
    }
    run(all.slice(0, at))
    old.exec(`
      INSERT INTO users (id, name, email)
        VALUES ('usr_prototype_01', 'Phillip', 'learner@prototype.lingoblack.test');
      INSERT INTO learner_settings (user_id, new_words_per_day, grading_mode, updated_at)
        VALUES ('usr_prototype_01', 15, 'full', 1794600000000);
      INSERT INTO courses (id, title, learning_language, answer_language)
        VALUES ('spanish-core-1000', 'Spanish Core 1000', 'es', 'en');
      INSERT INTO cards (id, course_id, position, term, part_of_speech, gender,
        answers, phonetic, example_text, example_translation)
        VALUES ('es-gato', 'spanish-core-1000', 1, 'gato', 'noun', 'masculine',
          '["cat"]', '/ˈɡato/', 'El gato duerme.', 'The cat sleeps.');
    `)
    // A review as 0023 logged it, with no spelling columns yet.
    old.exec(`
      INSERT INTO reviews (id, user_id, card_id, outcome, rating, reviewed_at,
        duration_ms, prior_state, prior_due, prior_last_review, prior_stability,
        prior_stability_fast, prior_difficulty, prior_learning_step,
        prior_scheduled_days)
      VALUES ('0b7e2a52-6c1f-4d0e-9a57-3f8a1c2d4e5f', 'usr_prototype_01',
        'es-gato', 'got_it', 3, 1794700000000, 4200, 'new', 1794700000000, NULL,
        0, 0, 0, 0, 0)`)
    run(all.slice(at, at + 1))

    expect(old.prepare("SELECT * FROM learner_settings").get()).toMatchObject({
      new_words_per_day: 15,
      grading_mode: "full",
      strict_spelling: "[]",
    })
    expect(old.prepare("SELECT ignore_case FROM cards").get()).toEqual({
      ignore_case: 0,
    })
    expect(
      old
        .prepare(
          "SELECT outcome, spelling_strict, spelling_errors FROM reviews"
        )
        .get()
    ).toEqual({
      outcome: "got_it",
      spelling_strict: null,
      spelling_errors: null,
    })
  })
})

describe("course_settings (#315)", () => {
  const row = (columns: string, values: string): string => `
    INSERT INTO course_settings (user_id, course_id${columns})
    VALUES ('usr_prototype_01', 'spanish-core-1000'${values})`

  it("follows Learning Settings in every column until one is set", () => {
    db.exec(row("", ""))

    expect(
      db
        .prepare(
          "SELECT new_words_per_day, auto_play, desired_retention FROM course_settings"
        )
        .get()
    ).toEqual({
      new_words_per_day: null,
      auto_play: null,
      desired_retention: null,
    })
  })

  it("keeps the values a course may change", () => {
    db.exec(
      row(", new_words_per_day, auto_play, desired_retention", ", 20, 0, 0.85")
    )

    expect(
      db
        .prepare(
          "SELECT new_words_per_day, auto_play, desired_retention FROM course_settings"
        )
        .get()
    ).toEqual({ new_words_per_day: 20, auto_play: 0, desired_retention: 0.85 })
  })

  it("keeps one row per learner and course", () => {
    db.exec(row("", ""))

    expect(() => db.exec(row("", ""))).toThrow(/UNIQUE constraint failed/)
  })

  it.each([
    ["new_words_per_day", "12", /course_settings_new_words_per_day_check/],
    ["new_words_per_day", "0", /course_settings_new_words_per_day_check/],
    ["auto_play", "2", /course_settings_auto_play_check/],
    ["desired_retention", "0.8", /course_settings_desired_retention_check/],
    ["desired_retention", "90", /course_settings_desired_retention_check/],
  ])("refuses %s = %s", (column, value, check) => {
    expect(() => db.exec(row(`, ${column}`, `, ${value}`))).toThrow(check)
  })

  it("refuses a course that does not exist", () => {
    expect(() =>
      db.exec(`
        INSERT INTO course_settings (user_id, course_id)
        VALUES ('usr_prototype_01', 'no-such-course')`)
    ).toThrow(/FOREIGN KEY constraint failed/)
  })

  it("goes with the learner", () => {
    db.exec(row("", ""))
    db.exec("DELETE FROM users")

    expect(count("course_settings")).toBe(0)
  })

  it("goes with the course", () => {
    db.exec(row("", ""))
    db.exec("DELETE FROM courses")

    expect(count("course_settings")).toBe(0)
  })
})
