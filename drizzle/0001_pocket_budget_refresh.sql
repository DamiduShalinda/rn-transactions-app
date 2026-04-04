CREATE TABLE `__new_transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`category` text NOT NULL,
	`spent_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_transactions` (`id`, `title`, `amount_cents`, `category`, `spent_at`)
SELECT `id`, `title`, `amount_cents`, `category`, `created_at`
FROM `transactions`
WHERE `kind` = 'expense';
--> statement-breakpoint
DROP TABLE `transactions`;
--> statement-breakpoint
ALTER TABLE `__new_transactions` RENAME TO `transactions`;
--> statement-breakpoint
CREATE TABLE `budget_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`monthly_budget_cents` integer NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
