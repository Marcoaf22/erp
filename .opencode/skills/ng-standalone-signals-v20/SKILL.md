---
name: ng-standalone-signals-v20
description: >
  Angular 20 Standalone Components + Signals patterns.
  Trigger: When creating components, services, or pipes in Angular 20.
license: Apache-2.0
metadata:
  author: gentleman-programming
  version: "1.0"
  scope: [frontend]
  auto_invoke: "Creating components, services, or pipes in Angular 20"
allowed-tools: Read, Edit, Write, Glob, Grep, Bash, WebFetch, WebSearch, Task
---

# Frontend Angular 20 Standalone & Signals

## Resumen
Estándares para el frontend del ERP. Foco en rendimiento extremo (OnPush), reactividad moderna (Signals) y arquitectura limpia (Standalone).

## Patrones Obligatorios

### 1. Componentes Standalone
- NUNCA usar `NgModule`.
- Cada componente DEBE ser `standalone: true`.
- Gestionar dependencias vía `imports: [...]` en el decorador del componente.

### 2. Reactividad con Signals
- Usar `signal()`, `computed()` y `effect()` para el estado local.
- Entrada de datos: Usar `input()` y `input.required()`.
- Salida de datos: Usar `output()`.
- Modelos: Usar `model()` para bidirectional binding.

### 3. Rendimiento OnPush
- Todos los componentes DEBEN usar `changeDetection: ChangeDetectionStrategy.OnPush`.
- Evitar lógica pesada en getters; usar `computed()` en su lugar.

### 4. Nuevo Control Flow (Angular 17+)
- Prohibido usar `*ngIf`, `*ngFor`, `*ngSwitch`.
- Usar estrictamente `@if`, `@for`, `@switch`.

### 5. Estilo y Naming (Código en Inglés)
- Variables y funciones: CamelCase (ej: `userDataSignal`).
- Archivos: kebab-case (ej: `user-profile.component.ts`).
- Documentación interna: Español.

## Errores Comunes
- ❌ Usar `BehaviorSubject` cuando un `Signal` es suficiente.
- ❌ Olvidar `OnPush` (provoca re-renders innecesarios).
- ❌ Usar formularios reactivos antiguos (preferir enfoques basados en Signals).

## Implementación
- Inyectar servicios con la función `inject()`.
- Validaciones preventivas en el frontend antes de enviar al backend.
