CREATE TABLE `config_document` (
	`scope` text PRIMARY KEY DEFAULT '' NOT NULL,
	`profile_id` text NOT NULL,
	`source_url` text NOT NULL,
	`schema_version` integer NOT NULL,
	`config_version` integer NOT NULL,
	`fetched_at` integer NOT NULL,
	`byte_length` integer NOT NULL,
	`sha256` text NOT NULL,
	`doc` text NOT NULL
);
