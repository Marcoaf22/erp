# Fiscal — SIAT Bolivia

## Integración

Documento `architecture/siat_integration.md` define el flujo completo.

## Factura Electrónica

### Flujo CUF

1. Generar CUF (Código Único de Facturación)
2. Estructurar XML con datos de factura
3. Firmar digitalmente con certificado
4. Generar código QR
5. Enviar a impuestos.gob.bo (si ELECTRONICA)
6. Almacenar respuesta

### Contenido XML

```xml
<facturaElectronica>
  <cuf>CUF...</cuf>
  <nitEmisor>1023457023</nitEmisor>
  <nroFactura>1</nroFactura>
  <fecha>2026-05-10T14:30:00</fecha>
  <montoTotal>1102.00</montoTotal>
  <iva>123.50</iva>
  <nitCliente>12345678-9</nitCliente>
</facturaElectronica>
```

## NIT Validation

Formato Bolivia: 8 dígitos + guión + dígito verificador
- `12345678-9`
- Validación: algoritmo de dígito verificador

## Modalidades

| Modalidad | Emisión |
|-----------|---------|
| `ELECTRONICA` | Online a impuestos.gob.bo |
| `COMPUTARIZADA` | Contingencia offline |

## Credit Note Fiscal

Credit Note sigue el mismo flujo de firma:
- CUF propio
- Referencia a factura original en XML
- Reversa de IVA e IT en campos dédiés

## Estados SIAT

| Estado | Descripción |
|--------|-------------|
| `PENDING` | Enviada, sin respuesta |
| `APPROVED` | Aceptada por SIAT |
| `REJECTED` | Rechazada, requiere corrección |
| `CANCELLED` | Anulada post-aprobación |