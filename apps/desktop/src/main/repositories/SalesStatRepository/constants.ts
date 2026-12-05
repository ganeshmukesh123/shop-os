/**
 * Rows per INSERT when the sales table is rebuilt. A row binds 9 values and SQLite (3.54.1, as
 * bundled) refuses a statement past 32,766 values, about 3,640 rows: 500 rows is 4,500 values.
 */
export const INSERT_BATCH_ROWS = 500;
