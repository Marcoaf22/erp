# Checklist de Optimización Frontend (Angular 20)

Para garantizar que el sistema ERP sea ultrarrápido y ofrezca una experiencia de usuario premium, incluso en navegadores con pocos recursos o con miles de registros en pantalla, toda la construcción en **Angular 20** debe adherirse estrictamente a este checklist antes de considerarse lista para producción.

---

## ⚡ 1. Modernización de Reactividad (Signals)

Con Angular 20, alejarse del sistema de detección de cambios tradicional pesado es mandatorio.

- [ ] **Uso Exclusivo de Signals:** Todos los estados y valores computados en los componentes deben utilizar `signal()`, `computed()` y `effect()`.
- [ ] **OnPush por Defecto:** Todos los componentes sin excepción deben declararse con `changeDetection: ChangeDetectionStrategy.OnPush`.
- [ ] **Zoneless (Opcional pero Recomendado):** Aspirar a desactivar completamente Zone.js usando proveZonelessChangeDetection() para ahorrar peso del _bundle_ y ciclos de CPU.

## 🧱 2. Sintaxis y Renderizado Optimizado

- [ ] **Uso de Nueva Sintaxis de Control de Flujo:** Reemplazar permanentemente `*ngIf`, `*ngFor` y `*ngSwitch` por la nueva sintaxis `@if`, `@for` y `@switch`.
- [ ] **Bloque @for Eficiente:** Cada vez que se renderice una tabla grande de inventario o facturas con `@for`, es **ESTRICTAMENTE OBLIGATORIO** utilizar el operando `track` para que Angular solo re-renderice el elemento alterado y no toda la grilla. Ejemplo: `@for (item of items; track item.id) { ... }`.
- [ ] **Uso de Bloques @defer:** Para componentes visuales pesados o que no aparecen inmediatamente en la pantalla inicial (ej. gráficas, formularios modales o componentes debajo del pliegue de la página), usar `@defer` para desencadenar el JavaScript solo cuando el usuario haga scroll o interactúe.

## 📦 3. Carga y Estructura (Lazy Loading Extremo)

- [ ] **Componentes Standalone:** Todo componente, directiva o pipe debe ser `standalone: true`. **NO** usar NgModules clásicos, reduciendo así la sobrecarga arquitectónica.
- [ ] **Rutas Perezosas (Lazy Routes):** Cada sub-módulo del ERP (Ventas, Compras, Recursos Humanos, Configuración) debe cargarse de manera perezosa con `loadComponent` o `loadChildren` a nivel del Router.
- [ ] **Precarga Estratégica:** Usar `PreloadAllModules` o estrategias custom de pre-carga para descargar silenciosamente en segundo plano el resto del ERP una vez que la pantalla principal cargó de manera inmediata.

## 📝 4. Manejo de Formularios según Criterio

- [ ] **Evitar Reactive Forms Innecesarios (Por ahora):** Siguiendo las reglas de la base de código actual, abordaremos los formularios aplicando **Template-Driven Forms (ngModel)** para formularios estándar, a menos que la validación asíncrona dinámica cruzada realmente dicte usar Formularios Reactivos.
- [ ] **Validaciones Nativas Modernas:** Aprovechar los atributos propios de HTML5 y los Validators sencillos de Angular junto con Signals para mantener un peso de procesamiento bajo por cada _input_ digitado.

## 🎨 5. Optmización Visual e Inferencia

- [ ] **Evitar Funciones Pesadas en el HTML:** NUNCA invocar una función dentro de las llaves de interpolación del template (ej. `{{ calcularImpuesto() }}`). Esto detona problemas masivos de rendimiento en cada ciclo de detección de cambios de Angular. Usar un Pipe personalizado o un Signal `computed()`.
- [ ] **Paginación Remota Obligatoria:** Las grillas de datos jamás deben descargar mil registros de golpe. Se debe integrar Server-Side Pagination (paginación del lado del servidor gestionada por NestJS) para cargar únicamente 50 o 100 renglones a la vez.

## 🗑️ 6. Prevención de Fugas de Memoria (Memory Leaks)

- [ ] **Destrucción de Suscripciones Clásicas:** Si se emplea alguna librería que todavía devuelva _Observables_ (como `HttpClient` si se cruza con RxJS), **debes** destruir las subscripciones usando `takeUntilDestroyed()`, o utilizando el pipe `async`.
- [ ] **Event Listeners Globales:** Todo evento pegado al `window` o `document` debe darse de baja en el hook `ngOnDestroy`.

---

> [!IMPORTANT]
> **Norma Final:** Antes de enviar cualquier "Pull Request", se debe correr el proyecto en modo producción y verificar a través de Lighthouse y la pestaña "Network" del navegador que los tiempos de Renderizado e Interactividad se mantienen por debajo de nuestro objetivo de los 2000ms.
