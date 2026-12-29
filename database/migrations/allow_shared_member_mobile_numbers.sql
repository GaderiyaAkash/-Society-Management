-- Apply once to an existing MySQL database created with the old schema.
-- The original schema creates the mobile unique index with the name `mobile`.
ALTER TABLE members DROP INDEX mobile;
