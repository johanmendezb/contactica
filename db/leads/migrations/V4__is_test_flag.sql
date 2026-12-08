-- V4: mark synthetic leads (edge contract suite, smoke tests). Additive and N-1 compatible: the column
-- has a default, so the previous web version keeps inserting without naming it.
-- Test leads are excluded from business metrics (docs/80-quality/testing-strategy.md).
ALTER TABLE lead_submission ADD COLUMN is_test boolean NOT NULL DEFAULT false;
