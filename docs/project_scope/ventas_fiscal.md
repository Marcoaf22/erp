# Módulo de Ventas y Fiscal: El Motor de Ingresos

Este módulo es la cara del negocio. Su objetivo es realizar transacciones rápidas, seguras y que cumplan automáticamente con todas las leyes del país.

---

## 1. Punto de Venta (POS - Point of Sale)
Interfaz optimizada para la operación diaria.
- **Venta Rápida:** Buscador por nombre o escaneo instantáneo por código de barras.
- **Múltiples Ventas Simultáneas:** Capacidad de "Poner en Espera" una cuenta (ej: un cliente que olvidó algo en el pasillo) sin detener la fila.
- **Cierre de Caja:** Reporte diario de ventas (X y Z) con cuadre de efectivo, tarjeta y otros medios.

## 2. Gestión de Clientes (CRM Básico)
Fidelización e historial.
- **Directorio Maestro:** Datos de contacto, identificación fiscal y dirección de despacho.
- **Saldos y Créditos:** Control de límites de crédito por cliente (ej: un cliente solo puede deber hasta $500).
- **Programa de Lealtad:** Sistema de puntos por cada compra (canjeables por descuentos o productos).

## 3. Facturación Inteligente y Fiscalidad
Legalidad sin esfuerzo manual.
- **Documentos PDF:** Generación de recibos, facturas y proformas (cotizaciones).
- **Control de Correlativos:** Numeración automática grabada por empresa.
- **Motor de Impuestos:** Cálculo de IVA (o el impuesto local) de forma dinámica por producto.
- **Retenciones:** Manejo automático de retenciones en la fuente si el cliente es "Gran Contribuyente".
- **Factura Electrónica:** Estructura de datos XML lista para firma digital y envío a la entidad estatal.

## 4. Estrategias Comerciales
Potenciador de ventas.
- **Motor de Promociones:** Configuración de ofertas temporales (2x1, % de descuento por volumen, días especiales).
- **Listas de Precios:** Diferentes precios para el mismo producto (Público, Mayorista, Distribuidor).

## 5. Reportes de Gestión Comercial
Visibilidad de la rentabilidad.
- **Ventas por Vendedor:** Para el cálculo de comisiones.
- **Top de Productos:** ¿Qué es lo que más se vende y qué no se mueve?
- **Gráficos de Ingresos:** Comparativa de ventas diarias/mensuales/anuales.

---

> [!TIP]
> **Seguridad Fiscal:**
> Una vez emitida una factura legal, el sistema bloquea su edición. Solo se permiten anulaciones mediante "Notas de Crédito" para mantener la integridad contable ante las autoridades.
