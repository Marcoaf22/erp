# Módulo de Inventario: El Corazón Físico

Este módulo controla el activo más importante de la empresa: sus productos. Está diseñado para manejar desde una pequeña tienda hasta múltiples bodegas distribuidas.

---

## 1. Catálogo Maestro de Productos (Modelado Independiente)
Gestión centralizada de la información de los artículos.
- **Variantes Propias:** Cada combinación de talla/color es un producto independiente con su propio SKU para una trazabilidad exacta.
- **Identificación:** SKU único, Nombre, Descripción y Marca.
- **Códigos:** Soporte para Códigos de Barras y QR.
- **Imágenes:** Galería de fotos por producto.
- **Categorización:** Estructura jerárquica (Categoría > Subcategoría).

## 2. Almacenes y Existencias (Stock)
- **Bodegas/Almacenes:** Ubicaciones físicas ilimitadas vinculadas a Sucursales.
- **Trazabilidad:** Control en tiempo real de saldos por cada Almacén.
- **Alertas de Reaprovisionamiento:** Stock Mínimo y Máximo configurables por producto y almacén.

## 3. Trazabilidad: Lotes y Vencimientos
- **Control de Lotes (Opcional):** El uso de lotes y fechas de vencimiento es configurable por producto, permitiendo flexibilidad según el rubro (Alimentos, Farmacia, etc.).
- **Método sugerido:** PEPS (Primero en Entrar, Primero en Salir).

## 4. Movimientos y Traslados (Confirmación Obligatoria)
- **Traslados Internos:** Registro de movimiento entre almacenes con flujo de seguridad (Salida de A -> En Tránsito -> Recepción confirmada en B).
- **Ajustes de Inventario:** Auditorías manuales para corrección de faltantes o sobrantes con justificación obligatoria.

## 5. Kits y Combos (Bundles)
- **Productos Compuestos:** Capacidad de crear productos tipo "Kit" que, al ser vendidos, descuentan automáticamente el stock de los componentes base.

---

> [!TIP]
> **Integración Contable:**
> Cada movimiento de inventario (Entrada/Salida/Ajuste) está preparado para generar automáticamente el asiento de "Costo de Ventas" en el módulo de Contabilidad.
