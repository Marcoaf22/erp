# Delta for Audit Logging

## ADDED Requirements

### Requirement: Soft Delete Support

The system MUST support soft deletion for all tenant-owned models by utilizing a `deleted_at` field.

#### Scenario: Soft deleting a record

- GIVEN an existing record with `deleted_at` set to `null`
- WHEN the system performs a delete operation
- THEN the record MUST NOT be removed from the database
- AND the `deleted_at` field MUST be set to the current timestamp
- AND subsequent queries MUST NOT return the record by default

#### Scenario: Querying records with soft delete

- GIVEN a record has been soft-deleted
- WHEN a standard query for the model is performed
- THEN the query MUST NOT return the soft-deleted record
