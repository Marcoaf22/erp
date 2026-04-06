# Módulo de Inventario: El Corazón Físico

Este módulo controla el activo más importante de la empresa: sus productos. Está diseñado para manejar desde una pequeña tienda hasta múltiples bodegas distribuidas.

---

## 1. Catálogo Maestro de Productos
Gestión centralizada de la información de los artículos.
- **Identificación:** SKU único, Nombre, Descripción detallada y Marca.
- **Códigos:** Soporte nativo para lectura y generación de **Códigos de Barras** (EAN/UPC) y **QR**.
- **Imágenes:** Galería de fotos por producto para facilitar la identificación en el POS.
- **Categorización:** Estructura jerárquica (Categoría > Subcategoría) para reportes segmentados.

## 2. Gestión de Existencias (Stock)
Control en tiempo real de lo que hay en estantería.
- **Unidades de Medida:** Configuración flexible (Unidades, Kilos, Litros, Cajas, etc.).
- **Stock Mínimo y Máximo:** Alertas automáticas para evitar quiebres de inventario o sobrestock.
- **Atributos Dinámicos:** Tallas, Colores o Variantes específicas por producto.

## 3. Trazabilidad: Lotes y Vencimientos
Fundamental para sectores como alimentos, farmacia o química.
- **Control de Lotes:** Registro de procedencia por cada entrada de mercancía.
- **Fechas de Expiración:** Listado de productos próximos a vencer con sistema de alertas preventivas.
- **Método de Despacho:** Configuración sugerida de PEPS (Primero en Entrar, Primero en Salir).

## 4. Multibodega y Traslados
Control para empresas con más de un punto físico.
- **Bodegas Ilimitadas:** Creación de múltiples almacenes (Principal, Sucursal A, Bodega de Dañados).
- **Traslados Internos:** Registro formal de movimiento de mercancía entre bodegas con estados (Pendiente, Enviado, Recibido).
- **Ajustes de Inventario:** Auditorías manuales para corrección de faltantes o sobrantes con justificación obligatoria.

## 5. Kits y Combos
Estrategia comercial integrada al inventario.
- **Productos Compuestos:** Creación de un "Kit Regalía" que, al venderse, descuenta automáticamente el stock de los 3 productos individuales que lo componen.

---

> [!TIP]
> **Integración Contable:**
> Cada movimiento de inventario (Entrada/Salida/Ajuste) está preparado para generar automáticamente el asiento de "Costo de Ventas" en el módulo de Contabilidad.
