# Objetivos del Proyecto: ERP Multi-Tenant Eficiente

Este documento define la visión y las metas técnicas fundamentales que guiarán el desarrollo de nuestro ERP. El enfoque principal es la **calidad empresarial con bajo costo operativo**.

---

## 1. Visión del Proyecto
Construir un ERP integral (Administración, Inventario, Ventas y Contabilidad) capaz de servir a miles de empresas (Tenants) de forma aislada, manteniendo una infraestructura ligera y económica.

## 2. Objetivo Técnico: Minimización de Carga (Eficiencia)
Para garantizar el bajo costo de los servidores y una velocidad de respuesta instantánea para el usuario, nuestra regla de oro es **minimizar las peticiones (requests) innecesarias**.

### **Estrategias para lograr la eficiencia:**
- **Validación Preventiva (Nestia SDK):** 
    - El Frontend detectará errores de datos antes de enviarlos al servidor. Esto evita procesar peticiones fallidas que consumen CPU.
- **Gestión de Estado Inteligente (Angular Signals):** 
    - No volveremos a pedir al servidor datos que ya tenemos en memoria (como el nombre de la empresa, el perfil del usuario o el catálogo de impuestos).
- **Peticiones Atómicas (Batching):** 
    - Cuando sea posible, agruparemos múltiples operaciones en una sola transacción para reducir los viajes de ida y vuelta al servidor.
- **Cache de Datos Maestos:** 
    - Usaremos estrategias de caché para información que cambia poco (ej: Plan de Cuentas), reduciendo así las consultas repetitivas a la base de datos.
- **Compilación AOT (Nestia/Typia):** 
    - Al usar Nestia, las validaciones y transformaciones de datos en el Backend son miles de veces más rápidas, lo que maximiza la capacidad de procesamiento del servidor.
- **Calidad de Datos e Integridad:**
    - **Escalabilidad Sin Colisiones:** Uso de UUID v7 para garantizar que el sistema nunca toque un techo técnico de migración de datos.
    - **Precisión Financiera Total:** Implementación de BigInt con factor de 1,000,000 (6 decimales) para que cuadre hasta la última millonésima de centavo en reportes masivos.

---

> [!NOTE]
> Cada nueva funcionalidad que se agregue al ERP debe ser evaluada bajo este prisma: **"¿Cómo podemos implementar esto enviando la menor cantidad de peticiones posible?"**
