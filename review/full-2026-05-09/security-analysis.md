# Security Analysis — Full Documentation Review

**Date**: 2026-05-10
**Agent**: security
**Scope**: Auth, JWT, CASL, RBAC, multi-tenant isolation, audit trail

---

## CRITICAL Issues

### C1: JWT Refresh Token — No Rotation Policy Documented

**File**: `docs/project_scope/administracion/security.md`

**Finding**: 
- JWT access token: 15 min TTL
- Refresh token: 7 días TTL
- **No mention of refresh token rotation** (single-use vs rotate-on-use)
- No mention of refresh token revocation on logout/password change

**Exploitation**:
- If a refresh token is stolen, attacker has 7 days of access
- No mechanism to invalidate old refresh tokens when user changes password
- No ` families` tracking ( Refresh Token Rotation)

**Remediation**:
```
- Implement refresh token rotation (one-time use)
- On each refresh, issue new refresh token + invalidate old
- Store refresh token families in DB for revocation
- Revoke all refresh tokens on: password change, logout-all, account lockout
```

---

### C2: RBAC — CASL Evaluation on Frontend Without Backend Verification

**File**: `docs/project_scope/administracion/rbac.md`

**Finding**: 
> "CASL evalúa permisos en milisegundos. No caching de permisos en frontend — se evalúa por request."

**Problem**: If CASL evaluates permissions on frontend and then makes a request, the backend must re-verify. If backend trusts frontend evaluation, it's a broken authz pattern.

**Exploitation**: Attacker modifies frontend CASL ability to escalate privileges (e.g., modify `can('manage', 'users')` in local state).

**Remediation**:
```
- Backend MUST re-evaluate CASL rules on every request
- Use @CaslAbility guard in NestJS that re-evaluates from DB/source
- Frontend CASL is only for UI hiding, not enforcement
```

---

### C3: Audit Log — tenantId Present But No User/Resource Isolation Validation

**File**: `docs/project_scope/administracion/security.md`

**Finding**: 
```typescript
AuditLog { id, tenantId, userId, action, entityType, entityId, metadata, timestamp }
```

**Problem**: 
- No mention of how tenantId is enforced on audit log reads
- Can a user in Tenant A query audit logs of Tenant B?
- No mention of audit log access control (who can read logs)

**Exploitation**: A user with `export:data` in Tenant A could potentially export audit logs if the query doesn't properly filter by tenantId.

**Remediation**:
```
- Audit logs MUST be filtered by tenantId at query level (ALS)
- Export:data permission should NOT grant audit log export
- Create separate permission: read:audit_logs
```

---

### C4: Session Management — No JWT Blacklisting/Revocation

**File**: `docs/project_scope/administracion/security.md`

**Finding**: 
- Active Sessions feature: device, IP, last activity, close remote session
- **No mention of JWT blacklist or token revocation list**
- If you close a session remotely, the JWT might still be valid until expiration (15 min)

**Exploitation**: User logs out on device A, but device B still has valid JWT until expiry.

**Remediation**:
```
- Implement JWT blacklist (Redis or DB)
- On logout / session close: add token JTI to blacklist until expiry
- Check blacklist on every authenticated request
```

---

## HIGH Issues

### H1: 2FA — No Backup Codes Storage Security

**File**: `docs/project_scope/administracion/security.md`

**Finding**: 
- TOTP (Google Authenticator / Authy)
- Códigos de backup de un solo uso

**Problem**: 
- No mention of how backup codes are hashed/stored
- Are backup codes stored in plaintext? Are they hashed like passwords?

**Remediation**:
```
- Hash backup codes with bcrypt similar to passwords
- Mark as used after single use (not physically deleted)
- Limit backup code usage to 24h window after 2FA disable request
```

---

### H2: Account Lockout — No Lockout of JWT Sessions

**File**: `docs/project_scope/administracion/security.md`

**Finding**:
- Configurable lockout: 5 attempts, 30 min lockout
- Desbloqueo manual por ADMIN

**Problem**: 
- If account is locked, existing JWT sessions (15 min TTL) are NOT invalidated
- Attacker could use already-issued tokens while account is "locked"

**Remediation**:
```
- On account lockout, add all user JTIs to blacklist
- Track issued JTIs in session table
- ADMIN unlock must not automatically re-enable existing sessions
```

---

### H3: Login/Logout Events — Missing IP and User-Agent Logging

**File**: `docs/project_scope/administracion/security.md`

**Finding**: Audit Log mentions login/logout but doesn't specify what data is captured.

**Problem**:
- IP address is mentioned in Active Sessions but not clearly in audit log
- User-Agent is not mentioned
- Geo-location based anomaly detection needs IP

**Remediation**:
```
AuditLog should capture:
- ipAddress (IPv4/IPv6)
- userAgent (parsed: browser, OS, device)
- geoLocation (if derivable from IP)
- sessionId (link to active session record)
```

---

### H4: Cross-Branch Transfer — Permission Check Not Specified

**File**: `docs/project_scope/inventario/transfers.md`

**Finding**: 
> "Requieren permisos de ADMIN en ambas sucursales"

**Problem**: 
- No mention of which specific permission enables cross-branch transfer
- Is it `transfer:warehouse` or a new `transfer:cross_branch`?
- How is "ADMIN in both branches" verified in code?

**Remediation**:
```
- Define explicit permission: transfer:cross_branch
- Implement branch-level admin check (user has ADMIN role in BOTH branches)
- Document in rbac.md
```

---

## MEDIUM Issues

### M1: CASL — No Mention of Entity Type Limitations

**File**: `docs/project_scope/administracion/rbac.md`

**Finding**: Permissions like `create:sale`, `read:ledger` but no mention of:
- Can user read ledger entries of other branch?
- Can MANAGER read sales of another branch in same tenant?

**Problem**: CASL rules should have branch/warehouse scoping built into the ability definition.

**Remediation**:
```
- CASL abilities should include conditions:
  ability.can('read', 'Ledger', { branchId: user.branchId })
- Document that all entity queries automatically filter by user's accessible branches
```

---

### M2: Audit Log — No Mention of Log Integrity Protection

**File**: `docs/project_scope/administracion/security.md`

**Finding**: Audit logs are created but no integrity protection mentioned.

**Problem**:
- Admin could modify/delete audit logs to hide malicious activity
- No chain-of-custody or append-only guarantee

**Remediation**:
```
- Audit logs table should be append-only (no UPDATE/DELETE permissions)
- Add hash chain: each log entry includes hash of previous entry
- Alternatively: write audit logs to a separate schema/DB with restricted access
```

---

### M3: Domain Events — No Authentication on Event Bus

**File**: `docs/architecture/domain_events.md`

**Finding**: 
> "Non-blocking strategy con DLQ"
> No mention of event authentication

**Problem**: 
- If event bus is internal, this may be acceptable
- If events cross service boundaries, no auth mentioned
- A compromised service could publish fake events

**Remediation**:
```
- If internal: document network isolation
- If cross-service: add service authentication (mTLS or signed events)
- Each event should include sourceServiceId for traceability
```

---

### M4: Live Activity — No Specification of Anomaly Detection

**File**: `docs/project_scope/administracion/security.md`

**Finding**:
> "Alertas de actividad inusual (horario, ubicación)"

**Problem**: 
- What triggers the alert? No rule defined
- No mention of thresholds (e.g., login from different country = alert)
- Is this automatic or manual review?

**Remediation**:
```
- Define explicit rules:
  - Login from new country within 1h of login from different country
  - Login outside business hours (configurable per tenant)
  - Multiple failed logins followed by success
- Document alert channels (email, in-app, SMS for critical)
```

---

## Security Edge Cases NOT Covered

### EC1: JWT Algorithm Confusion (Algorithm Confusion Attack)

**Not mentioned anywhere**

**Risk**: If the backend accepts multiple algorithms (RS256, HS256), attacker could forge tokens by changing algorithm field. Many JWT libraries are vulnerable to this by default.

**Remediation**: Always explicitly set and verify the expected algorithm. Do not trust `alg` field from token.

---

### EC2: CASL Injection via Dynamic Ability Construction

**Not mentioned**

**Risk**: If ability definitions are constructed from user input (e.g., `ability.can(action, resource)` where action comes from query param), attacker could inject conditions.

**Remediation**: 
```
- Never construct CASL abilities from unsanitized user input
- Use predefined permission constants
- Validate action/resource against allowlist
```

---

### EC3: Race Condition on Session Lockout Counter

**Not mentioned**

**Risk**: In distributed environment, failed login counter could be incremented from multiple instances simultaneously without proper locking, allowing more than configured attempts.

**Remediation**: Use atomic increment or distributed lock for failed attempt counter.

---

### EC4: Transfer Timeout — No Audit of Admin Decision

**File**: `docs/project_scope/inventario/transfers.md`

**Finding**: Admin decides on timeout (confirm, cancel, extend) but no audit of WHY the decision was made.

**Risk**: If stock is lost, no trail of admin reasoning for reconciliation.

**Remediation**:
```
- AuditLog for admin timeout decision must include:
  - reason field (free text)
  - previous timeoutAt and new timeoutAt (if extended)
  - supporting evidence (notes, photos)
```

---

### EC5: No Rate Limiting Documented

**Not mentioned in any security doc**

**Risk**: Brute force on login, OTP guessing, API abuse.

**Remediation**:
```
- Rate limit: 5 login attempts per minute per IP
- Rate limit: 3 OTP attempts per 10 minutes per account
- Rate limit: 100 API requests per minute per user
```

---

## Missing Audit Events

Based on domain events and security requirements, the following events are NOT documented but SHOULD be tracked:

### Missing Auth Events

| Event | Why Needed |
|-------|------------|
| `PasswordChanged` | Track when user changes own password |
| `PasswordResetRequested` | Track reset requests (can be abused) |
| `TwoFactorEnabled` | Security configuration change |
| `TwoFactorDisabled` | Security configuration change |
| `SessionRevoked` | Admin or user revoked a session |
| `FailedLoginAttempt` | Track brute force |
| `AccountLocked` | Alert on lockout |
| `AccountUnlocked` | Audit who unlocked and why |

### Missing RBAC Events

| Event | Why Needed |
|-------|------------|
| `RoleCreated` | Track role creation |
| `RoleUpdated` | Track permission changes |
| `RoleDeleted` | Track role deletion |
| `UserRoleAssigned` | Track role assignment changes |
| `UserRoleRemoved` | Track role removal |
| `PermissionDenied` | Log when CASL denies access (for anomaly detection) |

### Missing Data Access Events

| Event | Why Needed |
|-------|------------|
| `AuditLogExported` | Track who exports audit data |
| `DataExportRequested` | Track bulk data exports |
| `ReportGenerated` | Track sensitive report access |

### Missing Transfer Events

| Event | Why Needed |
|-------|------------|
| `TransferTimeout` | Already in doc but confirm it's logged as audit event |
| `TransferManuallyConfirmed` | Admin manual confirmation |
| `TransferManuallyCancelled` | Admin cancellation with reason |
| `TransferTimeoutExtended` | Admin extended timeout with reason |

---

## Summary

| Severity | Count | Focus |
|----------|-------|-------|
| CRITICAL | 4 | JWT rotation, CASL frontend trust, audit isolation, session revocation |
| HIGH | 4 | 2FA backup codes, lockout vs JWT, login metadata, cross-branch perms |
| MEDIUM | 4 | CASL entity scoping, log integrity, event auth, anomaly detection |
| Edge Cases | 5 | JWT alg confusion, CASL injection, race conditions, timeout audit, rate limit |
| Missing Events | 15 | Auth, RBAC, data access audit trails |

---

## Recommendations Priority

1. **Immediate**: Add JWT blacklist + refresh token rotation
2. **Immediate**: Backend re-verification of CASL on every request
3. **High**: Audit log access control + append-only protection
4. **High**: Account lockout must invalidate active JWT sessions
5. **Medium**: Define explicit anomaly detection rules
6. **Medium**: Hash backup codes like passwords