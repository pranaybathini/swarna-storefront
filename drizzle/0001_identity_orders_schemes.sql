CREATE TABLE `audit_log` (
	`id` varchar(40) NOT NULL,
	`at` datetime(3) NOT NULL,
	`actor_id` varchar(40) NOT NULL,
	`action` varchar(48) NOT NULL,
	`subject` varchar(80) NOT NULL,
	`detail` text,
	CONSTRAINT `audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `counters` (
	`name` varchar(40) NOT NULL,
	`value` bigint NOT NULL,
	CONSTRAINT `counters_name` PRIMARY KEY(`name`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` varchar(40) NOT NULL,
	`number` varchar(24) NOT NULL,
	`idempotency_key` varchar(64) NOT NULL,
	`user_id` varchar(40),
	`status` varchar(20) NOT NULL,
	`total_paise` bigint NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`doc` json NOT NULL,
	CONSTRAINT `orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `orders_number_unique` UNIQUE(`number`),
	CONSTRAINT `orders_idempotency_key_unique` UNIQUE(`idempotency_key`)
);
--> statement-breakpoint
CREATE TABLE `otp_challenges` (
	`phone` varchar(10) NOT NULL,
	`doc` json NOT NULL,
	CONSTRAINT `otp_challenges_phone` PRIMARY KEY(`phone`)
);
--> statement-breakpoint
CREATE TABLE `scheme_enrolments` (
	`id` varchar(40) NOT NULL,
	`number` varchar(24) NOT NULL,
	`user_id` varchar(40) NOT NULL,
	`plan_id` varchar(40) NOT NULL,
	`status` varchar(16) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`doc` json NOT NULL,
	CONSTRAINT `scheme_enrolments_id` PRIMARY KEY(`id`),
	CONSTRAINT `scheme_enrolments_number_unique` UNIQUE(`number`)
);
--> statement-breakpoint
CREATE TABLE `scheme_ledger` (
	`id` varchar(48) NOT NULL,
	`enrolment_id` varchar(40) NOT NULL,
	`at` datetime(3) NOT NULL,
	`kind` varchar(16) NOT NULL,
	`doc` json NOT NULL,
	CONSTRAINT `scheme_ledger_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scheme_plans` (
	`id` varchar(40) NOT NULL,
	`doc` json NOT NULL,
	CONSTRAINT `scheme_plans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` varchar(64) NOT NULL,
	`user_id` varchar(40) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	CONSTRAINT `sessions_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(40) NOT NULL,
	`phone` varchar(10) NOT NULL,
	`role` varchar(12) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`doc` json NOT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_phone_unique` UNIQUE(`phone`)
);
--> statement-breakpoint
CREATE INDEX `audit_at_idx` ON `audit_log` (`at`);--> statement-breakpoint
CREATE INDEX `orders_user_idx` ON `orders` (`user_id`);--> statement-breakpoint
CREATE INDEX `orders_created_idx` ON `orders` (`created_at`);--> statement-breakpoint
CREATE INDEX `orders_status_idx` ON `orders` (`status`);--> statement-breakpoint
CREATE INDEX `enrolments_user_idx` ON `scheme_enrolments` (`user_id`);--> statement-breakpoint
CREATE INDEX `ledger_enrolment_idx` ON `scheme_ledger` (`enrolment_id`,`at`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `users_role_idx` ON `users` (`role`);