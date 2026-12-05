-- Whether B was active before a merge, so a reversal gives it back as it was (PRD FR-ITM-009,
-- spec 002 research D6). Existing merge rows were all of active items: default 1. A plain ADD
-- COLUMN: the table is not rebuilt, so the append-only triggers from 0020 and 0021 stay.
ALTER TABLE `item_merge_log` ADD `merged_was_active` integer DEFAULT 1 NOT NULL CHECK (`merged_was_active` in (0, 1));
