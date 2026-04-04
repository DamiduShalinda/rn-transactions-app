ALTER TABLE `transactions` ADD `type` text DEFAULT 'expense' NOT NULL;
--> statement-breakpoint
ALTER TABLE `transactions` ADD `payment_status` text DEFAULT 'paid' NOT NULL;
