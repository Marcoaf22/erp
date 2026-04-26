---
name: ng-component-gen
description: Generador de componentes Angular 20 siguiendo mejores prácticas de standalone, signals y nuevo control flow (@if, @for).
---

# Angular 20 Component Generator

Skill para generar componentes Angular 20 consistentes y modernos.

## Principios Técnicos

1. **Standalone**: Siempre `standalone: true`. No usar NgModules.
2. **Signals**: Usar `signal`, `computed` y `effect` para manejo de estado.
3. **Control Flow**: Usar sintaxis `@if`, `@for`, `@switch`. Evitar `*ngIf`, `*ngFor`.
4. **Inputs/Outputs**: Usar funciones `input()`, `output()` y `model()`.

## Estructura Sugerida

Al crear un componente, incluir:

- TypeScript (`.ts`) con lógica y metadatos.
- Template Inline (para componentes pequeños) o archivo `.html`.
- CSS/SCSS encapsulado.
- Test unitario (`.spec.ts`).

## Ejemplo de Prompt para disparar

"Genera un componente de lista de usuarios usando signals y @for."

## Instrucciones para el Agente

- Verificar si `ng` CLI está disponible.
- Usar `ng generate component` como base si es posible.
- Ajustar código resultante a sintaxis Angular 20.
