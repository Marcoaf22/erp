# Módulo de Contabilidad Integral: El Cerebro Financiero

Este módulo es el destino final de toda la actividad del ERP. Su objetivo es convertir la operación de ventas e inventarios en estados financieros confiables y automáticos.

---

## 1. El Plan de Cuentas (Chart of Accounts)
La estructura jerárquica de la empresa.
- **Árbol de Cuentas:** Niveles ilimitados para Activos, Pasivos, Capital, Ingresos y Gastos.
- **Configuración por Tenant:** Cada empresa puede usar su propio plan de cuentas nacional.
- **Asignación Automática:** Enlace de cuentas a productos, bancos e impuestos para contabilización automática.

## 2. Asientos Contables y Partida Doble
Transparencia total en cada movimiento.
- **Generación Automática (Eventos):**
    - Venta POS ➡️ Débito Caja / Crédito Ingreso + IVA.
    - Compra Inventario ➡️ Débito Inventario / Crédito Banco.
    - Pago de Gasto ➡️ Débito Gasto / Crédito Caja.
- **Asientos Manuales:** Para ajustes contables específicos, depreciaciones o nóminas externas (con validación de cuadre DEBE = HABER).
- **Control de Cierre:** Capacidad de "Cerrar el Periodo" para impedir ediciones de meses anteriores.

## 3. Libros Obligatorios y Auxiliares
El registro histórico de la empresa.
- **Libro Diario:** Listado cronológico de todos los asientos del sistema.
- **Libro Mayor:** Vista detallada de los movimientos de cada cuenta contable invididualmente.
- **Libros de IVA:** Resumen de IVA débito y crédito para declaraciones fiscales.

## 4. Centros de Costos
Análisis de rentabilidad segmentado.
- **Gestión por Sucursal o Departamento:** ¿Qué tienda está gastando más? ¿Qué oficina es más rentable?
- **Distribución de Gastos:** Asignación de un gasto a un centro de costo específico o prorrateo.

## 5. Estados Financieros (Reportes Estratégicos)
Visibilidad para la toma de decisiones.
- **Balance General:** Foto instantánea de la situación financiera (Activos = Pasivos + Capital).
- **Estado de Resultados (P&L):** Análisis de utilidad bruta y neta restando los costos y gastos totales.
- **Balanza de Comprobación:** Listado de todas las cuentas con sus saldos para revisión rápida.

---

> [!IMPORTANT]
> **Integración Suprema:**
> Gracias a **Prisma**, manejamos transacciones atómicas. Esto significa que si una venta falla, el asiento contable nunca se crea, asegurando que los libros y la realidad siempre coincidan al 100%.
