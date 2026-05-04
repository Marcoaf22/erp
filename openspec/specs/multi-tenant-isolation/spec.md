# Multi-Tenant Isolation Specification

## Purpose

Ensure strict isolation of data between tenants in the ERP system.

## Requirements

### Requirement: Tenant Data Isolation

The system MUST enforce filtering by `tenantId` on all database queries for tenant-owned models.

#### Scenario: Querying tenant data

- GIVEN a user belongs to Tenant A
- WHEN the user performs a database query for a tenant-owned model
- THEN the system MUST automatically inject a `WHERE tenantId = 'TenantA'` clause
- AND the query MUST NOT return records belonging to other tenants
