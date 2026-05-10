# Métodos de Pago

## PaymentMethod

Lista de métodos configurables:

| Método | Código | Config |
|--------|--------|--------|
| Efectivo | `CASH` | — |
| Tarjeta Débito | `DEBIT` | terminal ID (futuro) |
| Tarjeta Crédito | `CREDIT` | terminal ID (futuro) |
| Transferencia Bancaria | `BANK_TRANSFER` | bankAccountId |
| Cheque | `CHECK` | — |
| QR Payment | `QR` | — |
| Crédito Cliente | `CLIENT_CREDIT` | — |

## Configuración por Branch

Cada sucursal activa los métodos que acepta.

## en Ventas

En POS, cliente selecciona método de pago:
- Pago único
- Split payment (parte efectivo, parte tarjeta)

## en Compras

 similarly para gastos y compras a proveedores.

## Cuadre

Reportes de cierre de caja filtran por método:
- Total efectivo
- Total tarjeta
- Total transferencia