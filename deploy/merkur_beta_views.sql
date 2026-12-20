DROP VIEW IF EXISTS `availabilities_view`;
CREATE VIEW `availabilities_view` AS
SELECT
  `availabilities`.`ID` AS `ID`,
  `availabilities`.`mod_date` AS `mod_date`,
  `availabilities`.`mod_by` AS `mod_by`,
  `availabilities`.`version_ID` AS `version_ID`,
  `availabilities`.`jurisdiction_ID` AS `jurisdiction_ID`,
  `availabilities`.`status` AS `status`,
  `availabilities`.`priority` AS `priority`,
  `availabilities`.`comment` AS `comment`,
  `versions`.`name_SORT` AS `version_name_SORT`
FROM (`availabilities` LEFT JOIN `versions` ON (`versions`.`ID` = `availabilities`.`version_ID`));

DROP VIEW IF EXISTS `features_view`;
CREATE VIEW `features_view` AS
SELECT
  `features`.`ID` AS `ID`,
  `features`.`mod_date` AS `mod_date`,
  `features`.`mod_by` AS `mod_by`,
  `features`.`ID_text` AS `ID_text`,
  `features`.`name` AS `name`,
  `features`.`version_ID` AS `version_ID`,
  `features`.`dev_URL` AS `dev_URL`,
  `features`.`description` AS `description`,
  `versions`.`name_SORT` AS `version_name_SORT`
FROM (`features` LEFT JOIN `versions` ON (`versions`.`ID` = `features`.`version_ID`));

DROP VIEW IF EXISTS `focus_groups_view`;
CREATE VIEW `focus_groups_view` AS
SELECT
  `focus_groups`.`ID` AS `ID`,
  `focus_groups`.`mod_date` AS `mod_date`,
  `focus_groups`.`mod_by` AS `mod_by`,
  `focus_groups`.`version_ID` AS `version_ID`,
  `focus_groups`.`jurisdiction_ID` AS `jurisdiction_ID`,
  `focus_groups`.`start_date` AS `start_date`,
  `focus_groups`.`video_URL` AS `video_URL`,
  `focus_groups`.`test_comment` AS `test_comment`,
  `focus_groups`.`ramifications` AS `ramifications`,
  `versions`.`name_SORT` AS `version_name_SORT`
FROM (`focus_groups` LEFT JOIN `versions` ON (`versions`.`ID` = `focus_groups`.`version_ID`))
ORDER BY `focus_groups`.`ID`;

DROP VIEW IF EXISTS `games_pview`;
CREATE VIEW `games_pview` AS
SELECT
  `games`.`ID` AS `ID`,
  `games`.`mod_date` AS `mod_date`,
  `games`.`mod_by` AS `mod_by`,
  `games`.`concept_ID` AS `concept_ID`,
  `games`.`platform_ID` AS `platform_ID`,
  `games`.`resolution_ID` AS `resolution_ID`,
  `games`.`ID_text` AS `ID_text`,
  `games`.`version_from_ID` AS `version_from_ID`,
  `games`.`video_URL` AS `video_URL`,
  `games`.`volatility` AS `volatility`,
  `games`.`lines` AS `lines`,
  `games`.`reels` AS `reels`,
  `games`.`rtps` AS `rtps`,
  `games`.`max_bet` AS `max_bet`,
  `games`.`top_award_base` AS `top_award_base`,
  `games`.`top_award_feature` AS `top_award_feature`,
  `games`.`version_removed_ID` AS `version_removed_ID`,
  `games`.`gli11` AS `gli11`,
  `games`.`dev_URL` AS `dev_URL`,
  `games`.`game_rules` AS `game_rules`,
  `game_concepts`.`name` AS `name`,
  `game_concepts`.`studio_ID` AS `studio_ID`
FROM (`games` LEFT JOIN `game_concepts` ON (`game_concepts`.`ID` = `games`.`concept_ID`));

DROP VIEW IF EXISTS `installations_view`;
CREATE VIEW `installations_view` AS
SELECT
  `installations`.`ID` AS `ID`,
  `installations`.`mod_date` AS `mod_date`,
  `installations`.`mod_by` AS `mod_by`,
  `installations`.`version_ID` AS `version_ID`,
  `installations`.`jurisdiction_ID` AS `jurisdiction_ID`,
  `installations`.`venue_ID` AS `venue_ID`,
  `installations`.`first_install_date` AS `first_install_date`,
  `installations`.`live` AS `live`,
  `installations`.`test` AS `test`,
  `installations`.`planned` AS `planned`,
  `installations`.`perf_rating` AS `perf_rating`,
  `installations`.`tech_rating` AS `tech_rating`,
  `installations`.`BI_URL` AS `BI_URL`,
  `installations`.`video_URL` AS `video_URL`,
  `installations`.`first_install_type` AS `first_install_type`,
  `installations`.`rtp` AS `rtp`,
  `installations`.`test_comment` AS `test_comment`,
  `installations`.`planned_comment` AS `planned_comment`,
  `installations`.`removal_comment` AS `removal_comment`,
  `installations`.`removal_date` AS `removal_date`,
  `versions`.`name_SORT` AS `version_name_SORT`
FROM (`installations` LEFT JOIN `versions` ON (`versions`.`ID` = `installations`.`version_ID`))
ORDER BY `installations`.`ID`;
