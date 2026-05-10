# Plan de Cuentas (Chart of Accounts)

## Estructura

Árbol jerárquico de cuentas por tenant:

```
1. ACTIVOS
├── 1.1 Activos Corrientes
│   ├── 1.1.1 Caja
│   ├── 1.1.2 Bancos
│   └── 1.1.3 Cuentas por Cobrar
├── 1.2 Activos No Corrientes
│   ├── 1.2.1 Inmuebles
│   └── 1.2.2 Maquinaria
└── ...

5. GASTOS
├── 5.1 Gastos Operativos
│   ├── 5.1.1 Sueldos
│   └── 5.1.2 Servicios
└── ...
```

## Campos de Cuenta

- `code` — ej: "1.1.1" (único por tenant)
- `name` — nombre descriptivo
- `type` — ACTIVO, PASIVO, CAPITAL, INGRESO, GASTO
- `parentId` — cuenta padre (null para raíz)
- `isDetail` — si tiene movimiento o es agrupador
- `usedFor` — propósito: CAJA, BANCO, IVA_DEBITO, IVA_CREDITO, etc.

## Cuentas Especiales

El sistema reserva ciertas cuentas:

| Código | Uso |
|--------|-----|
| `1.1.1` | Caja |
| `1.1.2` | Bancos |
| `2.1.01` | IVA Dédito |
| `2.1.02` | IVA Crédito |
| `4.1.01` | Ventas |
| `5.1.XX` | Costo de Ventas |

## Configuración por Tenant

Cada empresa puede:
- Agregar cuentas propias
- Editar nombres
- Agregar niveles de detalle

No puede eliminar cuentas usadas en asientos.

## Asignación Automática

Cuentas vinculadas a:
- `bankAccount` → cuenta bancaria
- `tax` → cuenta de IVA/IT
- `cashBox` → cuenta de caja