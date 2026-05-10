# Proveedores (Suppliers)

## Datos del Proveedor

- `code` — código interno único por tenant
- `name` — razón social o nombre
- `nit` — NIT Bolivia (8 dígitos + dígito verificador)
- `email` — correo electrónico
- `phone` — teléfono de contacto
- `address` — dirección fiscal
- `city` — ciudad
- `country` — país (default: Bolivia)

## Clasificación

| Tipo | Descripción |
|------|-------------|
| `NORMAL` | Proveedor regular |
| `GRAN_CONTRIBUYENTE` | Sujeto a RC-IVA en pagos |
| `INTERNATIONAL` | Proveedor internacional (sin NIT) |

## Datos Fiscales

- `taxId` — NIT o identificación fiscal
- `vatStatus` — SI / NO (responsable IVA)
- `iceContributor` — SI / NO (contribuyente ICE)

## Estado

| Estado | Descripción |
|--------|-------------|
| `ACTIVE` | Puede recibir órdenes |
| `INACTIVE` | No se muestra en selección |

## Contactos

Un proveedor puede tener múltiples contactos:
- `name` — nombre del contacto
- `role` — cargo
- `email` — email
- `phone` — teléfono

## Términos de Pago

- `paymentTermsDays` — días para pago (ej: 30, 60, 90)
- `creditLimit` — límite de crédito con el proveedor
- `currency` — moneda de facturación preferida (BOB, USD, EUR)

## Auditoría

- `createdAt`, `updatedAt`, `deletedAt`
- `createdByUserId`