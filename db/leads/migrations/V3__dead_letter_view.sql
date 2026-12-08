-- V3: operator view for manual review of dead-lettered leads.
-- No payload column: the operator view carries no PII. Additive (expand) change.

CREATE VIEW lead_dead_letter AS
SELECT s.id,
       s.site,
       s.form_key,
       s.created_at,
       o.attempts,
       o.last_error
FROM lead_submission s
JOIN lead_outbox o ON o.submission_id = s.id
WHERE o.status = 'dead_letter';

GRANT SELECT ON lead_dead_letter TO lead_worker;
