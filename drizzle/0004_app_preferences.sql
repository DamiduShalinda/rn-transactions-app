CREATE TABLE `app_preferences` (
	`id` integer PRIMARY KEY NOT NULL,
	`text_scale` text DEFAULT 'medium' NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
