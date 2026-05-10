# SIAT Integration — Bolivia Fiscal

## Overview

SIAT (Sistema de Información de la Administración Tributaria) es el sistema de facturación electrónica de Bolivia.

## Flujo Completo

```
[VENTA] → [GENERAR CUF] → [CONSTRUIR XML] → [FIRMAR] → [ENVIAR] → [RECIBIR RESPUESTA]
```

---

## 1. CUF — Código Único de Facturación

### Algoritmo de Generación

El CUF es un código de 44 dígitos que contiene:
- Nit Emisor
- Fecha/Hora (formato AAAAMMDDHHmmss)
- Número de Factura
- Branch ID
- Modalidad
- Tipo Emisión
- Código Documento Sector

```
CUF = Nit + FechaHora + NroFactura + BranchCode + Modality + EmissionType + DocSector + DigitoVerificador
```

### Implementación

```typescript
function generateCUF(params: {
  nit: string
  date: Date
  invoiceNumber: number
  branchCode: string
  modality: 'ELECTRONICA' | 'COMPUTARIZADA'
  emissionType: 'ONLINE' | 'OFFLINE'
  documentSectorCode: number
}): string {
  const data = `${params.nit}${formatDate(params.date)}${pad(params.invoiceNumber, 6)}${params.branchCode}${MODALITY[params.modality]}${EMISSION[params.emissionType]}${pad(params.documentSectorCode, 2)}`
  return data + calculateVerdigit(data)  // 44 dígitos
}
```

---

## 2. XML Structure

### Factura Electrónica

```xml
<?xml version="1.0" encoding="UTF-8"?>
<facturaElectronica xmlns="http://www.siat.gob.bo/">
  <cufd>CUF...</cufd>
  <cuis>CUIS...</cuis>
  <cuf>CUF...</cuf>

  <cabecera>
    <nitEmisor>1023457023</nitEmisor>
    <razonSocialEmisor>EMPRESA SAC</razonSocialEmisor>
    <municipio>LA PAZ</municipio>

    <numeroFactura>1</numeroFactura>
    <nitCliente>12345678-9</nitCliente>
    <razonSocialCliente>CLIENTE SA</razonSocialCliente>

    <fechaEmision>2026-05-10T14:30:00</fechaEmision>
    <montoTotal>1102.00</montoTotal>
    <montoGravado>1000.00</montoGravado>
    <iva>123.50</iva>
    <ice>0</ice>
    <exento>0</exento>

    <codigoMoneda>BOB</codigoMoneda>
    <tipoCambio>1</tipoCambio>

    <formaPago>CONTADO</formaPago>
  </cabecera>

  <detalle>
    <producto>
      <codigoProducto>001</codigoProducto>
      <descripcion>Producto X</descripcion>
      <cantidad>1</cantidad>
      <precioUnitario>869.57</precioUnitario>
      <montoTotal>869.57</montoTotal>
      <montoDescuento>0</montoDescuento>
      <subTotal>869.57</subTotal>
      <unidadMedida>unidad</unidadMedida>

      <iva>113.04</iva>
      <ice>0</ice>
      <ventasGrabadas>869.57</ventasGrabadas>
      <ventasExentas>0</ventasExentas>
    </producto>
  </detalle>

  <footer>
    <cantidadProductos>1</cantidadProductos>
    <totalBruto>869.57</totalBruto>
    <totalDescuento>0</totalDescuento>
    <importeBase>869.57</importeBase>
    <tasaIva>13</tasaIva>
    <ivaCFT>113.04</ivaCFT>
    <montoTotalSubsidio>0</montoTotalSubsidio>
    <totalSujetoIva>982.61</totalSujetoIva>
    <literalDocumento>SON MIL CIENTO DOS 00/100 BOLIVIANOS</literalDocumento>
    <direccionComprador>-</direccionComprador>
  </footer>
</facturaElectronica>
```

---

## 3. Firma Digital

### Proceso

1. Serializar XML a string canonónico
2. Calcular hash SHA-256
3. Firmar con certificado digital (.p12) usando RSA-SHA256
4. Incluir firma en `<firmaDigital>` del XML

### Certificado

- Formato: PKCS#12 (.p12 o .pfx)
- Almacenado en: `siat_config.certificateUrl`
- Contraseña: `siat_config.certificatePassword`

```typescript
import { sign } from 'crypto'

function signXML(xml: string, certificate: Buffer, password: string): string {
  const p12 = parsePKCS12(certificate, password)
  const canonicalXML = toCanonical(xml)
  const hash = sha256(canonicalXML)
  return sign('RSA-SHA256', hash, p12.privateKey, p12.certificate)
}
```

---

## 4. Código QR

### Contenido

El QR contiene JSON firmado:
```json
{
  "nit": "1023457023",
  "cuf": "CUF...",
  "fecha": "20260510T143000",
  "montoTotal": "1102.00",
  "leyenda": "Ley N° 453"
}
```

### Generación

```typescript
function generateQR(params: {
  nit: string
  cuf: string
  amount: string
}): Buffer {
  const data = JSON.stringify(params)
  return qrcode.toBuffer(data, { type: 10 })
}
```

---

## 5. Envío a Impuestos.gob.bo

### Endpoints

| Ambiente | URL |
|----------|-----|
| Producción | https://www.impuestos.gob.bo |
| testing | https://exterior.impuestos.gob.bo |

### Modalidades

#### ONLINE (Electrónica)
1. Enviar XML firmado
2. Esperar respuesta sincronica
3. Almacenar resultado (aprobado/rechazado)

#### OFFLINE (Computarizada)
1. Generar archivo de contingencia
2. Sincronizar cuando haya conexión
3. Mantener cola de pendientes

### Retry

- 3 intentos con backoff exponencial
- Después de 3 fallos: marcar como `PENDING_RETRY` y reintentar en siguiente hora
- Conserver logs de todos los intentos

---

## 6. Credit Notes (Notas de Crédito)

### Flujo

```
1. Cliente solicita anulación
2. Vendedor crea Credit Note
3. Credit Note firma y envía a SIAT (nuevo CUF)
4. SIAT valida y devuelve
5. Factura original pasa a VOIDED
```

### XML de Credit Note

Diferencias con factura:
- `<tipoDocumentoSector>` = 2 (notas de crédito)
- Referencia a factura original en `<codigoFacturaOriginal>`
- Montos negativos (reversan IVA/IT)

---

## 7. Estados SIAT

| Estado | Descripción | Acción |
|--------|-------------|--------|
| `PENDING` | Enviado, sin respuesta | Esperar |
| `APPROVED` | Aceptado por SIAT | Continuar |
| `REJECTED` | Rechazado | Corregir y reemitir |
| `CANCELLED` | Anulado post-aprobación | Credit Note |

---

## 8. Configuración Requerida

Ver `administracion/siat_config.md` para:
- Certificate management
- CUIS/CUFD retrieval
- Branch configuration
- Modalidad selection

---

## 9. Leyendas Obligatorias

El footer debe incluir literal con monto en palabras y leyenda:
- "Ley N° 453"
- "El impuesto IVA ha sido liquidado..."

---

## 10. Error Handling

| Código Error | Significado | Acción |
|--------------|-------------|--------|
| `001` | CUF inválido | Regenerar CUF |
| `002` | NIT no existe | Verificar config |
| `025` | Secuencia ya utilizada | Reintentar con nuevo número |
| `420` | Timeout | Retry |

---

## 11. Testing

- Ambiente de pruebas disponible
- Facturas de prueba con datos ficticios
- Validación de firma y QR