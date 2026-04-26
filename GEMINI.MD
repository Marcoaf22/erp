# GEMINI.MD - Directrices del Proyecto ERP Multi-Tenant

Este archivo contiene las instrucciones fundamentales y mandatos de arquitectura para el desarrollo del ERP. Estas directrices tienen precedencia absoluta sobre cualquier otra configuración general.

## 1. Visión y Objetivos

- **ERP Multi-Tenant Eficiente:** Calidad empresarial con bajo costo operativo.
- **Regla de Oro:** Minimizar peticiones (requests) innecesarias para garantizar escalabilidad y bajo consumo de CPU/Memoria.
- **Arquitectura:** Base de Datos Compartida con Separación Lógica (Shared Database, Separate Row) mediante `tenantId`.
- **general:** Utiliza buenas practicas en desarrollo de software, Sigue el estilo mas actual de nest js y angular 20.

## 2. Estándares Técnicos Globales

- **Identidad:** Uso mandatorio de **UUID v7** para IDs técnicos y un `code` (Folio de Negocio) legible para el usuario.
- **Precisión Financiera:** Uso mandatorio de `BigInt` con un factor de escala de 1,000,000 (6 decimales) para todos los campos de dinero.
- **Paginación:** Uso mandatorio de **Cursor Pagination** basada en UUID v7 para tablas de alto volumen.
- **Auditoría:** Implementación de **Soft Delete** (`deleted_at`) en todas las tablas de negocio.

## 3. stack

- Angular 20: Estrategia `OnPush` por defecto para máxima eficiencia.
- NestJS 11: **Validación:** Uso de **Nestia/Typia** para validación AOT (Ahead-Of-Time), optimizando el rendimiento del servidor.
- PostgreSQL
- Prisma
- Bun: AsyncLocalStorage para gestionar el contexto del `tenantId`.

## 5. Convenciones de Desarrollo

- **Idiomas:**
  - **Código:** Nombres de variables, funciones, clases y archivos estrictamente en **Inglés**.
  - **Documentación y Comunicación:** Comentarios, archivos MD y explicaciones al usuario estrictamente en **Español**.
- **Estructura de Carpetas:** Seguir la estructura de "Monolito Modular" definida en `docs/architecture/implementation_plan.md`.
- **Calidad:** Adherirse a los principios de diseño limpio y patrones de diseño apropiados (Inyección de dependencias, composición sobre herencia).

## 6. Flujo de Trabajo

2. **Estrategia:** Priorizar soluciones que reduzcan la carga del servidor.
3. **Validación:** Cada cambio debe ser verificado empíricamente, asegurando que el aislamiento del tenant se mantenga íntegro.

## 7. Generacion de herramientas de IA

- Todas las herramientas, skills o hooks etc. se deben generar en el proyecto mismo no en otra carpeta

## 8. Consideraciones

- Always respond in Spanish (code in english), event input english
- Not use large (simplify) explanatory comments unless requested
- usa la skill /caveman siempre
