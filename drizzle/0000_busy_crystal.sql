CREATE TABLE `result` (
	`user` integer NOT NULL,
	`mode` text NOT NULL,
	`play` text NOT NULL,
	`map` integer NOT NULL,
	`ended` text NOT NULL,
	`pp` real,
	`details` text NOT NULL,
	`captured` integer NOT NULL,
	PRIMARY KEY(`user`, `mode`, `play`)
);
--> statement-breakpoint
CREATE INDEX `by_time` ON `result` (`user`,`mode`,`ended`);--> statement-breakpoint
CREATE TABLE `source_cache` (
	`key` text PRIMARY KEY NOT NULL,
	`updated` integer NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `by_update` ON `source_cache` (`updated`);--> statement-breakpoint
CREATE TABLE `daily` (
	`user` integer NOT NULL,
	`mode` text NOT NULL,
	`day` text NOT NULL,
	`pp` real NOT NULL,
	`rank` integer,
	`accuracy` real NOT NULL,
	`plays` integer NOT NULL,
	`score` real NOT NULL,
	`captured` integer NOT NULL,
	PRIMARY KEY(`user`, `mode`, `day`)
);
--> statement-breakpoint
CREATE TABLE `map_features` (
	`id` integer PRIMARY KEY NOT NULL,
	`updated` integer NOT NULL,
	`summary` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `player` (
	`user` integer NOT NULL,
	`mode` text NOT NULL,
	`name` text NOT NULL,
	`key` text NOT NULL,
	`country` text NOT NULL,
	`pp` real NOT NULL,
	`rank` integer,
	`captured` integer NOT NULL,
	`profile` text NOT NULL,
	PRIMARY KEY(`user`, `mode`)
);
--> statement-breakpoint
CREATE INDEX `by_nick` ON `player` (`key`,`mode`);