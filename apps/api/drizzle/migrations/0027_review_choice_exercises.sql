-- Two exercises join the review log (#137): picking a word's meaning, or the word, from a few.
--
-- SQLite can't change a column's CHECK, and drizzle-kit would rebuild the table, which drops
-- 0014's trigger. So a new column takes the new CHECK, the old one's values, then its name.
-- No trigger or index names `exercise`, so it can be dropped. Written by hand.

ALTER TABLE `reviews` ADD `exercise_next` text DEFAULT 'meaning-typed' NOT NULL
	CONSTRAINT "reviews_exercise_check" CHECK("exercise_next" in ('meaning-typed', 'listening-flip', 'term-typed', 'picture-flip', 'meaning-choice', 'term-choice'));--> statement-breakpoint
UPDATE `reviews` SET `exercise_next` = `exercise`;--> statement-breakpoint
ALTER TABLE `reviews` DROP COLUMN `exercise`;--> statement-breakpoint
ALTER TABLE `reviews` RENAME COLUMN `exercise_next` TO `exercise`;
