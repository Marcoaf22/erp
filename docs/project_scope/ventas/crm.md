# CRM — Gestión de Clientes

## Cliente

Datos maestro:
- `name` — nombre o razón social
- `nit` — NIT Bolivia (8 dígitos + dígito verificador)
- `email` — correo electrónico
- `phone` — teléfono
- `address` — dirección

## Límite de Crédito

Por cliente:
- `creditLimit` — monto máximo que puede deber
- `availableCredit` — calculado en tiempo real

Si `saldo > creditLimit`:
- Bloquea venta a crédito
- Notifica al ADMIN

## Saldo del Cliente

- `balance` — deuda actual
- Movimientos: pagos, ventas a crédito, notas de crédito

## Programa de Lealtad

### Puntos por Compra

```
Compra de 100 BOB → 10 puntos
1 punto = 1 BOB de descuento
```

### Canjes

- Productos canjeables por puntos
- Descuentos monetarios por puntos
- Configuración de ratio puntos/bolivianos

### historial

Registro de:
- Puntos ganados por compra
- Puntos canjeados
- Puntos expirados (anual, configurable)

## Facturas del Cliente

Historial completo de facturas con:
- Estado (pagada, pendiente, cancelada)
- Monto
- Fecha