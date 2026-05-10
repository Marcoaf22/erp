# 🏎️ NestJS: Checklist de Optimización "High-Performance"

Para evitar los problemas de memoria RAM del pasado en este ERP, seguiremos estrictamente estos lineamientos técnicos desde el día 1.

---

## 🚀 1. Motor de Ejecución (Runtime & Engine)
- [ ] **Usar Fastify en lugar de Express:** Configurar `NestFactory.create<NestFastifyApplication>` en `main.ts`. Fastify es ~2x más rápido y gestiona mejor el pool de memoria.
- [ ] **Configurar Bun como Runtime (Opcional pero recomendado):** Ejecutar NestJS con `bun run start` para reducir el "cold start" y el consumo de RAM base del proceso de Node.
- [ ] **Activar Producción Correctamente:** Asegurar que `NODE_ENV=production` esté presente. Esto deshabilita logs pesados y optimiza dependencias internas.

---

## 🧠 2. Gestión de Memoria (Inyección de Dependencias)
- [ ] **Prohibido el `Scope.REQUEST` Global:** No usar inyección de dependencias a nivel de petición (Request-Scoped) a menos que sea inevitable. Esto previene que Nest cree miles de copias de servicios en RAM por cada clic del usuario.
- [ ] **Pasar Contexto por Argumento:** En lugar de inyectar el usuario en el constructor del servicio, pasarlo como parámetro en las funciones: `vender(user, data)`.

---

## 📊 3. Manejo de Datos (Base de Datos & JSON)
- [ ] **Paginación Estricta:** Ningún endpoint debe devolver "todos" los registros. Límite por defecto de 50 registros por página.
- [ ] **Uso de Streams para Reportes:** Si un cliente pide un Excel/PDF masivo, usar `ReadStream` de la base de datos hacia el cliente, sin cargar todo el array en memoria.
- [ ] **ORM Ligero / SQL Builder:** Usar Prisma o Kysely para evitar que cada fila de la DB se convierta en una "clase pesada" con decoradores dentro de JS.
- [ ] **Deduplicación de Objetos:** Evitar guardar grandes estructuras de configuración o datos estáticos en variables globales de la aplicación.

---

## 🧹 4. Limpieza y Middleware
- [ ] **Middleware Selectivo:** No aplicar middlewares pesados (como `body-parser` inmenso o loggers detallados) a todas las rutas.
- [ ] **Desactivar Validación en Rutas de Lectura:** No usar `ValidationPipe` en endpoints que solo devuelven datos (GET) si no es necesario validar filtros complejos.
- [ ] **Configurar `class-transformer` con cuidado:** Evitar transformar miles de objetos JS a Clases si solo se van a enviar como JSON plano al frontend (Angular).

---

## 🛠️ 5. Infraestructura y Monitoreo
- [ ] **Configurar Límites de Memoria (Max Old Space Size):** Establecer `--max-old-space-size=1024` (o el límite del VPS) para que el Garbage Collector actúe antes de que el servidor colapse.
- [ ] **Graceful Shutdown:** Implementar el cierre limpio de conexiones para que la RAM se libere correctamente al reiniciar o actualizar el servidor.
