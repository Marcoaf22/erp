# Phase 2: Security Specialist — Cross-Review

**Date**: 2026-05-10
**Reviewer**: security
**Scope**: All Phase 1 findings from 10 agents

---

## Agreements

### backend + postgres-specialist + code-reviewer + performance
**PrismaService sin $extends = CRITICAL de aislamiento multi-tenant**

Todos coinciden: sin `$extends`, cada query del repository debe manualmente incluir `tenantId`. Esto no es solo un issue de、性能a — es un FAIL OPEN arquitectónico. Si un developer olvida `tenantId` en CUALQUIER query, datos cross-tenant se exponen. No hay defensa en profundidad.

**Severity real**: CRITICAL (seguridad), no solo performance.

### backend + postgres-specialist + frontend
**Tenant spoofing via header + DTO tenantId**

- `TenantMiddleware` solo extrae de `x-tenant-id` header (spoofable)
- `user.repository.ts` usa `tenantId` DEL DTO (cliente-controlado)
- Frontend no envía `tenantId` en header via interceptor

**Cadena de ataque completa**:
1. Attacker crea cuenta en Tenant A
2. Modifica `x-tenant-id` header a `tenant-b-uuid`
3. O发送请求 con `tenantId: 'tenant-b-uuid'` en DTO
4. Sin verificación de que el usuario pertenece al tenant del token

**Severity real**: CRITICAL — bypass completo de aislamiento.

### erp-specialist + code-reviewer + devops
**infrastructure.md contradice AD-01 sobre RLS vs ALS**

- AD-01: "ALS sobre RLS" (Application-Level Security via Prisma $extends)
- infrastructure.md línea 24: "Row-Level Security (RLS)"
- `docs/README.md` dice lo mismo que AD-01

Esto genera confusión que puede llevar a implementar RLS (overhead, incompatibilidad con connection pool compartido) cuando la decisión arquitectónica es ALS + Prisma Extensions.

**Impacto seguridad**: Configuraciones contradictorias = implementación incorrecta = data leak potencial.

### code-reviewer + erp-auditor
**Soft delete inconsistente**

- `tenant.repository.ts` `softDelete()` actualiza `updatedAt` en lugar de `deletedAt`
- Muchos métodos del repository no filtran `deletedAt`
- Auditor no puede confiar en "eliminación" de registros — los datos "eliminados" siguen accesibles

**Severity real**: CRITICAL para auditoría y compliance.

### security (Phase 1) + backend + frontend
**No hay re-verificación de CASL en backend**

- Frontend usa CASL para UI hiding (permisos en milisegundos, dice la docs)
- Backend NO re-verifica CASL en cada request
- Attacker puede modificar estado local de CASL para escalar privilegios

**Severity**: CRITICAL — broken authorization pattern.

---

## Disagreements

### performance vs todos los demás
**performance califica PrismaService sin $extends como "performance issue"**

Difiero: `$extends` no es solo optimización — es el mecanismo primario de aislamiento de tenant. Sin él:
- Cada query es vulnerable a cross-tenant leak si el developer olvida `tenantId`
- No hay defense-in-depth
- El default es FAIL OPEN (expone datos) vs FAIL CLOSE (niega acceso)

**Posición desde seguridad**: Es CRITICAL porque es arquitectónico, no incremental.

### devops: "Dockerfiles no existen" 
**Posición matizada**: Los Dockerfiles SÍ existen en `docs/devops/docker.md` como documentación. El problema real es:
1. No están en el repo principal (`Dockerfile` en root)
2. Usan `node:20-alpine` cuando docs dicen Bun
3. El compose de prod no existe

**Severity real**: HIGH (infraestructura incompleta), no CRITICAL de security por sí solo.

### erp-specialist: "Credit Note RC-IVA" como HIGH
**Desde perspectiva security**: Es CRITICAL porque:
- RC-IVA involve retención de impuestos — dinero real
- Manejo incorrecto puede significar evasión fiscal o deuda no declarada
- Impacto legal significativo en Bolivia

---

## Attack Surface Analysis

### Vector 1: Cross-Tenant Data Exfiltration (CRITICAL)
**Cadena completa**:
```
1. Attacker obtiene cuenta válida en Tenant A
2. Modifica x-tenant-id header a UUID de Tenant B
3. Backend recibe token JWT válido + header spoofeado
4. Si tenantId se toma del DTO: la query se ejecuta contra Tenant B
5. Todos los datos de Tenant B expuestos
```

**Condiciones necesarias**:
- TenantMiddleware extrae de header (no del JWT)
- Repository usa tenantId del DTO (no del contexto de seguridad)
- Ningún $extends que inyecte tenantId automáticamente

**Todos estos están presentes según los hallazgos**.

### Vector 2: Privilege Escalation via CASL Manipulation (CRITICAL)
```
1. Attacker inicia sesión normal
2. Modifica local CASL ability: ability.can('manage', 'all')
3. Accede a endpoints de ADMIN que no debería
4. Backend no re-verifica — acepta la request
```

### Vector 3: Stolen JWT Exploitation (HIGH)
```
1. Refresh token robado (7 días TTL, sin rotation)
2. Access token robado (15 min TTL, sin blacklist)
3. Ataque tiene ventana de 7 días de acceso válido
4. Logout no invalida tokens existentes
5. Account lockout no invalida JWT activos
```

### Vector 4: Financial Manipulation via Floating Point (HIGH)
```
1. multiply() usa factor: number (floating point)
2. 1.13 no es representable exactamente en binary floating point
3. Acumulación de errores de rounding en transacciones monetarias
4.可能导致税务计算错误或财务记录不准确
```

### Vector 5: Audit Trail Gap (CRITICAL per erp-auditor)
```
1. Transfer timeout deja stock "en tránsito" sin evento
2. Kit rollback no genera evento trazable
3. Auditor no puede reconstruir qué pasó con mercadería
4. Posible fraud undetectable
```

---

## Security Priorities

### P0 — Immediate (Stopper)

| Priority | Finding | Impact | Fix |
|----------|---------|--------|-----|
| P0-1 | `findByEmail` ignora `tenantId` | Cross-tenant leak confirmado | Cambiar a `findFirst({ where: { email, tenantId } })` |
| P0-2 | PrismaService sin `$extends` | FAIL OPEN en todas las queries | Implementar `$extends` en `onModuleInit()` |
| P0-3 | `tenantId` del DTO, no del contexto | Header spoofing + DTO spoofing | Extraer `tenantId` SOLO del JWT/clsvia CLS |
| P0-4 | TenantMiddleware solo header-based | Spoofing trivial de tenant | Extraer `tenantId` del JWT decode |
| P0-5 | Frontend no envía `tenantId` header | Contexto de tenant incompleto | Crear `TenantInterceptor` |

### P1 — This Week

| Priority | Finding | Impact | Fix |
|----------|---------|--------|-----|
| P1-1 | Backend no re-verifica CASL | Privilege escalation via frontend | Implementar `@CaslAbility` guard en NestJS |
| P1-2 | Refresh token sin rotation | Token theft exploitation window | Implementar refresh token rotation |
| P1-3 | Sin JWT blacklist | Tokens válidos post-logout | Agregar JTI a blacklist en logout |
| P1-4 | Soft delete no funciona | Datos "eliminados" siguen accesibles | Corregir `softDelete()` a `deletedAt` |
| P1-5 | `multiply()` con floating point | Acumulación de errores de rounding | Cambiar a `factor: bigint` con escala |

### P2 — This Iteration

| Priority | Finding | Impact | Fix |
|----------|---------|--------|-----|
| P2-1 | infrastructure.md contradice AD-01 | Confusión RLS vs ALS | Actualizar infraestructura.md a ALS-only |
| P2-2 | Account lockout no invalida JWT | Locked account still accessible | Agregar JTIs a blacklist en lockout |
| P2-3 | No rate limiting documentado | Brute force attacks | Definir rate limits en security.md |
| P2-4 | Backup codes sin hash | Backup codes plaintext storage | Hash con bcrypt como passwords |
| P2-5 | Login events sin IP/User-Agent | Forensic capability reduced | Capturar IP + User-Agent en login events |

---

## Consensus Points

Items where TODOS los agentes coinciden:

### 1. `findByEmail()` sin filtrado por `tenantId`
- **backend**: CRITICAL
- **postgres-specialist**: CRITICAL  
- **code-reviewer**: CRITICAL
- **performance**: CRITICAL
- **security**: CRITICAL

**Consenso total**: Esta es la vulnerabilidad más verificada independientemente.

### 2. PrismaService no implementa `$extends`
- **backend**: CRITICAL
- **code-reviewer**: CRITICAL
- **performance**: CRITICAL
- **db-architect**: CRITICAL (menciona como parte de ALS no testeado)
- **security**: CRITICAL

**Consenso total**: La arquitectura de aislamiento documentada NO está implementada.

### 3. TenantContext viene del header, no del JWT
- **backend**: HIGH (spoofing)
- **postgres-specialist**: CRITICAL (spoofable)
- **frontend**: CRITICAL (no envía header)

**Consenso total**: El diseño de extraer tenant del header es vulnerable.

### 4. Documentación contradice implementación
- **code-reviewer**: Contradicciones RLS/ALS en docs
- **devops**: infrastructure.md dice RLS, AD-01 dice ALS
- **erp-specialist**: infrastructure.md contradice AD-01
- **performance**: Menciona query patterns faltantes

**Consenso total**: La documentación y el código no están alineados — brecha entre lo documentado y lo que existe.

### 5. Soft delete no funciona correctamente
- **code-reviewer**: ERROR (actualiza `updatedAt` no `deletedAt`)
- **erp-auditor**: CRITICAL (audit trail gap)
- **db-architect**: SCHEMA (VOIDED vs deletedAt conflict)

**Consenso total**: El patrón soft delete está documentado pero la implementación está rota.

---

## New Security Insights from Combined Analysis

### Insight 1: Chain of Trust Rupture

La cadena de confianza está completamente rota:

```
Frontend Token → Header tenantId → DTO tenantId → Repository query
     ↓                  ↓                ↓              ↓
   CASL UI        Header spoof     DTO spoof      Query cross-tenant
```

Cada eslabón puede ser comprometido independientemente. Un attacker solo necesita romper UN eslabón para acceder a datos cross-tenant.

**Recomendación**: La cadena debe ser:
```
JWT → CLS context → $extends auto-injection → Repository query
```
Con `tenantId` EXTRAÍDO del JWT y NUNCA aceptable del header o DTO para queries.

### Insight 2: Security Documentation vs Implementation Gap

El proyecto tiene EXCELENTE documentación de seguridad (security.md, rbac.md) con:
- JWT con 15min/7días TTL
- 2FA con TOTP
- Account lockout
- Active sessions
- CASL permissions

**PERO**: La implementación real tiene:
- Sin refresh token rotation
- Sin JWT blacklist
- Sin backend CASL re-verification  
- Sin account lockout invalidation of sessions
- Sin IP/User-Agent logging

**Gap**: La documentación de seguridad ES BUENA pero la implementación REAL no la refleja. Esto es peligroso porque los reviewers/confianza en la seguridad del sistema se basa en docs, no en código.

### Insight 3: Financial Attack Surface via Architecture

Hay una cadena de vulnerabilidades que afecta directamente la integridad financiera:

1. `multiply()` con floating point → rounding errors →税务计算错误
2. Soft delete no funciona → transacciones pueden ser "eliminadas" sin audit trail
3. Transfer timeout no genera evento → stock en tránsito sin contabilidad
4. Kit rollback no trazable → costo de componentes indefinido
5. Entries no balancean (accounting-specialist) → contabilidad siempre incorrecta

**Impacto compuesto**: Un attacker o incluso un bug puede causar:
- Inventario desincronizado con contabilidad
- Estados financieros incorrectos
- Deuda fiscal no declarada por errores de IT/IVA
- Imposibilidad de auditar qué pasó con mercadería

**Severity**: CRITICAL para compliance Bolivia (SIAT).

### Insight 4: Missing Security Events = Undetectable Attacks

security.md documenta auth events pero FALTAN:

| Evento | Por qué importa para seguridad |
|--------|-------------------------------|
| `FailedLoginAttempt` | Detectar brute force |
| `PermissionDenied` | Detectar enumeration attacks |
| `AuditLogExported` | Detectar data exfiltration |
| `RoleChanged` | Detectar privilege escalation |
| `TokenRefreshed` | Detectar token theft patterns |

Sin estos eventos, un attacker puede operar silenciosamente.

**Recomendación**: El sistema de eventos domain_events.md debe incluir auth/security events para SIEM integration.

### Insight 5: No Rate Limiting = Enumeration Attacks

**No mencionado en security.md ni en ningún lado**:

- Rate limiting en login (5 attempts/min per IP)
- Rate limiting en OTP (3 attempts/10 min per account)
- Rate limiting en API (100 req/min per user)

**Sin rate limiting**:
- Enumeration de emails válidos via `findByEmail`
- Brute force de passwords
- OTP guessing
- API abuse

**El ataque a `findByEmail`** se vuelve trivial:
```
for email in rockyou.txt:
  POST /auth/login { email, password: "anything" }
  if response != "invalid credentials":
    print(f"Valid email: {email}")
```

---

## Summary

| Category | Count | Highest Risk |
|----------|-------|--------------|
| CRITICAL | 12 | Cross-tenant data leak via findByEmail |
| HIGH | 15 | Privilege escalation via CASL |
| MEDIUM | 8 | Financial errors via floating point |
| Edge Cases | 5 | Undetectable attacks due to missing audit events |

**Conclusión**: El proyecto tiene una arquitectura de seguridad documentada sólida pero UNA BRECHA CRÍTICA entre docs y código. Las vulnerabilidades de aislamiento multi-tenant son las más urgentes — el sistema puede perder datos de tenants actualmente. Las vulnerabilidades de auth son graves pero explotables solo con token theft.

**Orden de fix**:
1. Blindar aislamiento multi-tenant ($extends + tenant del JWT + no DTO tenantId)
2. Implementar CASL backend re-verification
3. Agregar JWT blacklist + refresh rotation
4. Corregir soft delete
5. Fix multiply() floating point