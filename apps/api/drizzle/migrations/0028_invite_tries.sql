ALTER TABLE `invites` ADD `tries` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `pending_invite` text;--> statement-breakpoint
CREATE INDEX `users_pending_invite_idx` ON `users` (`pending_invite`);