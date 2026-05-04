# Financial Precision Specification

## Purpose

Ensure accurate representation of monetary values using BigInt.

## Requirements

### Requirement: Monetary Value Representation

The system MUST represent all monetary values as `BigInt` with a scale factor of 1,000,000.

#### Scenario: Storing monetary value

- GIVEN a monetary amount of 10.00
- WHEN the system stores this value in a monetary field
- THEN the system MUST store the value as 10,000,000 in the `BigInt` field
