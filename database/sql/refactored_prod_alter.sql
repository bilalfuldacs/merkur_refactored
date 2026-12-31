-- Safe schema updates for the refactored MERKURflow app.
-- Import this file in phpMyAdmin after importing the production merkurflow dump.
-- Do not paste it into the SQL box. Safe to run again.
-- Does not drop original MerkurFlow tables or data.

-- Laravel login / cache / queue / session tables
CREATE TABLE IF NOT EXISTS `personal_access_tokens` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `tokenable_type` varchar(255) NOT NULL,
  `tokenable_id` bigint(20) UNSIGNED NOT NULL,
  `name` text NOT NULL,
  `token` varchar(64) NOT NULL,
  `abilities` text DEFAULT NULL,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
  KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`, `tokenable_id`),
  KEY `personal_access_tokens_expires_at_index` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cache` (
  `key` varchar(255) NOT NULL,
  `value` mediumtext NOT NULL,
  `expiration` bigint(20) NOT NULL,
  PRIMARY KEY (`key`),
  KEY `cache_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `cache_locks` (
  `key` varchar(255) NOT NULL,
  `owner` varchar(255) NOT NULL,
  `expiration` bigint(20) NOT NULL,
  PRIMARY KEY (`key`),
  KEY `cache_locks_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
  `id` varchar(255) NOT NULL,
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `payload` longtext NOT NULL,
  `last_activity` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `sessions_user_id_index` (`user_id`),
  KEY `sessions_last_activity_index` (`last_activity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `jobs` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `queue` varchar(255) NOT NULL,
  `payload` longtext NOT NULL,
  `attempts` smallint(5) UNSIGNED NOT NULL,
  `reserved_at` int(10) UNSIGNED DEFAULT NULL,
  `available_at` int(10) UNSIGNED NOT NULL,
  `created_at` int(10) UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `jobs_queue_index` (`queue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_batches` (
  `id` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `total_jobs` int(11) NOT NULL,
  `pending_jobs` int(11) NOT NULL,
  `failed_jobs` int(11) NOT NULL,
  `failed_job_ids` longtext NOT NULL,
  `options` mediumtext DEFAULT NULL,
  `cancelled_at` int(11) DEFAULT NULL,
  `created_at` int(11) NOT NULL,
  `finished_at` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `failed_jobs` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `uuid` varchar(255) NOT NULL,
  `connection` text NOT NULL,
  `queue` text NOT NULL,
  `payload` longtext NOT NULL,
  `exception` longtext NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `migrations` (
  `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `migration` varchar(255) NOT NULL,
  `batch` int(11) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- App columns missing from the 6 Dec 2026 production dump
ALTER TABLE `feedback_submissions`
  ADD COLUMN IF NOT EXISTS `admin_notes` text DEFAULT NULL AFTER `reviewed_by`;

ALTER TABLE `feedback_submissions`
  MODIFY `mod_by` int(10) UNSIGNED NULL;

ALTER TABLE `dynamic__users`
  ADD COLUMN IF NOT EXISTS `avatar` varchar(120) DEFAULT NULL AFTER `initials`,
  ADD COLUMN IF NOT EXISTS `iceattendent2027` tinyint(1) NOT NULL DEFAULT 0;

ALTER TABLE `dynamic__posts`
  ADD COLUMN IF NOT EXISTS `num_dislikes` int(10) UNSIGNED NOT NULL DEFAULT 0 AFTER `num_likes`,
  ADD COLUMN IF NOT EXISTS `num_comments` int(10) UNSIGNED NOT NULL DEFAULT 0 AFTER `num_replies`;

ALTER TABLE `static__docs`
  ADD COLUMN IF NOT EXISTS `mod_by` int(10) UNSIGNED DEFAULT NULL AFTER `id`;

UPDATE `static__docs`
SET `mod_by` = 1
WHERE `mod_by` IS NULL;

-- Community comments / dislikes used by the refactored Community page
CREATE TABLE IF NOT EXISTS `dynamic__comments` (
  `ID` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `mod_date` timestamp NOT NULL DEFAULT current_timestamp(),
  `mod_by` int(10) UNSIGNED NOT NULL,
  `post_ID` int(10) UNSIGNED NOT NULL,
  `parent_ID` int(10) UNSIGNED DEFAULT NULL,
  `note` text NOT NULL,
  PRIMARY KEY (`ID`),
  KEY `comments_mod_by` (`mod_by`),
  KEY `comments_post` (`post_ID`),
  KEY `comments_parent` (`parent_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `dynamic__dislikes` (
  `ID` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `mod_date` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `mod_by` int(10) UNSIGNED NOT NULL,
  `post_ID` int(10) UNSIGNED NOT NULL,
  `active` tinyint(1) NOT NULL,
  PRIMARY KEY (`ID`),
  UNIQUE KEY `dislikes_mod_by-post` (`mod_by`, `post_ID`),
  KEY `dislikes_post` (`post_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `dynamic__comments` (`mod_date`, `mod_by`, `post_ID`, `note`)
SELECT p.`mod_date`, p.`mod_by`, p.`parent_ID`, p.`note`
FROM `dynamic__posts` p
WHERE p.`parent_ID` IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM `dynamic__comments` c
    WHERE c.`post_ID` = p.`parent_ID` AND c.`mod_by` = p.`mod_by` AND c.`note` = p.`note`
  );

UPDATE `dynamic__posts` p
SET p.`num_comments` = (
  SELECT COUNT(*) FROM `dynamic__comments` c WHERE c.`post_ID` = p.`ID`
)
WHERE p.`parent_ID` IS NULL;

-- SIH roadmap tables used by this app. Production currently has team_roadmap_* instead.
CREATE TABLE IF NOT EXISTS `sih_roadmap_milestones` (
  `ID` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `title` varchar(160) NOT NULL,
  `description` text DEFAULT NULL,
  `year` smallint(5) UNSIGNED NOT NULL,
  `quarter` tinyint(3) UNSIGNED NOT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'planned',
  `target_date` date DEFAULT NULL,
  `is_hidden` tinyint(1) NOT NULL DEFAULT 0,
  `sort_order` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `created_by` int(10) UNSIGNED NOT NULL,
  `mod_by` int(10) UNSIGNED NOT NULL,
  `mod_date` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`ID`),
  KEY `idx_sih_roadmap_period` (`year`, `quarter`, `is_hidden`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `sih_roadmap_links` (
  `ID` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `milestone_ID` int(10) UNSIGNED NOT NULL,
  `label` varchar(120) NOT NULL,
  `url` varchar(500) NOT NULL,
  `sort_order` smallint(5) UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`ID`),
  KEY `idx_sih_roadmap_link_milestone` (`milestone_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `sih_roadmap_comments` (
  `ID` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `milestone_ID` int(10) UNSIGNED NOT NULL,
  `body` text NOT NULL,
  `mod_by` int(10) UNSIGNED NOT NULL,
  `mod_date` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`ID`),
  KEY `idx_sih_roadmap_comment_milestone` (`milestone_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `sih_roadmap_attachments` (
  `ID` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `milestone_ID` int(10) UNSIGNED NOT NULL,
  `original_name` varchar(255) NOT NULL,
  `stored_name` varchar(80) NOT NULL,
  `mime` varchar(120) NOT NULL,
  `size` int(10) UNSIGNED NOT NULL,
  `mod_by` int(10) UNSIGNED NOT NULL,
  `mod_date` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`ID`),
  KEY `idx_sih_roadmap_file_milestone` (`milestone_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `sih_roadmap_quarters` (
  `ID` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `year` smallint(5) UNSIGNED NOT NULL,
  `quarter` tinyint(3) UNSIGNED NOT NULL,
  PRIMARY KEY (`ID`),
  UNIQUE KEY `uq_sih_roadmap_quarter_period` (`year`, `quarter`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `sih_roadmap_editors` (
  `ID` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_ID` int(10) UNSIGNED NOT NULL,
  `created_by` int(10) UNSIGNED NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`ID`),
  UNIQUE KEY `uq_sih_roadmap_editor_user` (`user_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO `sih_roadmap_quarters` (`year`, `quarter`)
SELECT q.`year`, q.`quarter`
FROM `team_roadmap_quarters` q
WHERE NOT EXISTS (
  SELECT 1 FROM `sih_roadmap_quarters` s
  WHERE s.`year` = q.`year` AND s.`quarter` = q.`quarter`
);

INSERT INTO `sih_roadmap_milestones`
  (`ID`, `title`, `description`, `year`, `quarter`, `status`, `target_date`, `is_hidden`, `sort_order`, `created_by`, `mod_by`, `mod_date`)
SELECT m.`ID`, m.`title`, m.`summary`, q.`year`, q.`quarter`, m.`status`, m.`target_date`, m.`hidden`, m.`sort_order`, m.`created_by`, m.`mod_by`, m.`mod_date`
FROM `team_roadmap_milestones` m
INNER JOIN `team_roadmap_quarters` q ON q.`ID` = m.`quarter_ID`
WHERE NOT EXISTS (
  SELECT 1 FROM `sih_roadmap_milestones` s WHERE s.`ID` = m.`ID`
);

INSERT INTO `sih_roadmap_links` (`ID`, `milestone_ID`, `label`, `url`, `sort_order`)
SELECT l.`ID`, l.`milestone_ID`, LEFT(l.`label`, 120), l.`url`, l.`sort_order`
FROM `team_roadmap_links` l
WHERE NOT EXISTS (
  SELECT 1 FROM `sih_roadmap_links` s WHERE s.`ID` = l.`ID`
);

INSERT INTO `sih_roadmap_comments` (`ID`, `milestone_ID`, `body`, `mod_by`, `mod_date`)
SELECT c.`ID`, c.`milestone_ID`, c.`body`, c.`created_by`, c.`created_at`
FROM `team_roadmap_comments` c
WHERE NOT EXISTS (
  SELECT 1 FROM `sih_roadmap_comments` s WHERE s.`ID` = c.`ID`
);

INSERT INTO `sih_roadmap_attachments` (`ID`, `milestone_ID`, `original_name`, `stored_name`, `mime`, `size`, `mod_by`, `mod_date`)
SELECT f.`ID`, f.`milestone_ID`, f.`original_name`, f.`stored_name`, CONCAT('application/', f.`ext`), f.`bytes`, f.`uploaded_by`, f.`created_at`
FROM `team_roadmap_files` f
WHERE NOT EXISTS (
  SELECT 1 FROM `sih_roadmap_attachments` s WHERE s.`ID` = f.`ID`
);

INSERT INTO `sih_roadmap_editors` (`user_ID`, `created_by`, `created_at`, `updated_at`)
SELECT e.`user_ID`, e.`added_by`, e.`added_at`, e.`added_at`
FROM `team_roadmap_editors` e
WHERE NOT EXISTS (
  SELECT 1 FROM `sih_roadmap_editors` s WHERE s.`user_ID` = e.`user_ID`
);

-- Field Trials dashboard records and files. Lookups already use the dump tables.
CREATE TABLE IF NOT EXISTS `field_trial_catalog` (
  `ID` int(10) UNSIGNED NOT NULL,
  `payload` longtext NOT NULL,
  `mod_by` int(10) UNSIGNED DEFAULT NULL,
  `mod_date` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `field_trial_assets` (
  `ID` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `owner_key` varchar(191) NOT NULL,
  `original_name` varchar(180) NOT NULL,
  `stored_name` varchar(80) NOT NULL,
  `mime` varchar(120) DEFAULT NULL,
  `bytes` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `uploaded_by` int(10) UNSIGNED DEFAULT NULL,
  `uploaded_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`ID`),
  KEY `idx_ft_assets_owner` (`owner_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Microsoft Authenticator / TOTP columns and recovery codes.
ALTER TABLE `dynamic__users` ADD COLUMN IF NOT EXISTS `totp_secret` varchar(512) DEFAULT NULL COMMENT 'Encrypted TOTP secret' AFTER `password`;
ALTER TABLE `dynamic__users` ADD COLUMN IF NOT EXISTS `totp_enabled` tinyint(1) NOT NULL DEFAULT 0 AFTER `totp_secret`;
ALTER TABLE `dynamic__users` ADD COLUMN IF NOT EXISTS `totp_confirmed_at` datetime DEFAULT NULL AFTER `totp_enabled`;
ALTER TABLE `dynamic__users` ADD COLUMN IF NOT EXISTS `totp_last_step` int(10) UNSIGNED DEFAULT NULL AFTER `totp_confirmed_at`;

CREATE TABLE IF NOT EXISTS `dynamic__totp_recovery_codes` (
  `ID` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_ID` int(10) UNSIGNED NOT NULL,
  `code_hash` varchar(255) NOT NULL,
  `used_at` datetime DEFAULT NULL,
  PRIMARY KEY (`ID`),
  KEY `idx_totp_recovery_user` (`user_ID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Speed up home dashboard and latest-changes sorts.
CREATE INDEX IF NOT EXISTS `game_concepts_mod_date_index` ON `game_concepts` (`mod_date`);
CREATE INDEX IF NOT EXISTS `games_mod_date_index` ON `games` (`mod_date`);
CREATE INDEX IF NOT EXISTS `game_reuses_mod_date_index` ON `game_reuses` (`mod_date`);
CREATE INDEX IF NOT EXISTS `features_mod_date_index` ON `features` (`mod_date`);
CREATE INDEX IF NOT EXISTS `versions_mod_date_index` ON `versions` (`mod_date`);
CREATE INDEX IF NOT EXISTS `builds_mod_date_index` ON `builds` (`mod_date`);
CREATE INDEX IF NOT EXISTS `dongles_mod_date_index` ON `dongles` (`mod_date`);
CREATE INDEX IF NOT EXISTS `defects_mod_date_index` ON `defects` (`mod_date`);
CREATE INDEX IF NOT EXISTS `version_milestones_mod_date_index` ON `version_milestones` (`mod_date`);
CREATE INDEX IF NOT EXISTS `build_milestones_mod_date_index` ON `build_milestones` (`mod_date`);
CREATE INDEX IF NOT EXISTS `game_milestones_mod_date_index` ON `game_milestones` (`mod_date`);
CREATE INDEX IF NOT EXISTS `cabinets_mod_date_index` ON `cabinets` (`mod_date`);
CREATE INDEX IF NOT EXISTS `compatibilities_mod_date_index` ON `compatibilities` (`mod_date`);
CREATE INDEX IF NOT EXISTS `availabilities_mod_date_index` ON `availabilities` (`mod_date`);
CREATE INDEX IF NOT EXISTS `installations_mod_date_index` ON `installations` (`mod_date`);
CREATE INDEX IF NOT EXISTS `focus_groups_mod_date_index` ON `focus_groups` (`mod_date`);
CREATE INDEX IF NOT EXISTS `releases_mod_date_index` ON `releases` (`mod_date`);
CREATE INDEX IF NOT EXISTS `jurisdictions_mod_date_index` ON `jurisdictions` (`mod_date`);
CREATE INDEX IF NOT EXISTS `markets_landbased_mod_date_index` ON `markets_landbased` (`mod_date`);
CREATE INDEX IF NOT EXISTS `markets_online_mod_date_index` ON `markets_online` (`mod_date`);
CREATE INDEX IF NOT EXISTS `partners_mod_date_index` ON `partners` (`mod_date`);
CREATE INDEX IF NOT EXISTS `venues_mod_date_index` ON `venues` (`mod_date`);
CREATE INDEX IF NOT EXISTS `partner_activities_mod_date_index` ON `partner_activities` (`mod_date`);
CREATE INDEX IF NOT EXISTS `strat_domains_mod_date_index` ON `strat_domains` (`mod_date`);
CREATE INDEX IF NOT EXISTS `strat_components_mod_date_index` ON `strat_components` (`mod_date`);
CREATE INDEX IF NOT EXISTS `stakes_jurisdictions_mod_date_index` ON `stakes_jurisdictions` (`mod_date`);
