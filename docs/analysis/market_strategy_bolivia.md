# Análisis de Mercado y Estrategia - Bolivia ERP

Este documento resume la estrategia comercial, técnica y legal para el despliegue del ERP en el mercado boliviano, basada en las investigaciones y decisiones tomadas durante la fase de diseño.

---

## 1. Pilares Fundamentales del Sistema

Para que el sistema sea competitivo en Bolivia, debe cubrir obligatoriamente estos cuatro pilares:

### A. Facturación en Línea (SFE - SIN)

- **Normativa:** Cumplimiento estricto del Sistema de Facturación en Línea (SIAT).
- **Enfoque Técnico:** Uso de una API externa (como Cucu.bo o Emizor) para acelerar la salida al mercado, desacoplando la lógica fiscal del núcleo del ERP.
- **Funcionalidades Clave:**
  - Gestión de CUFD (Código Único de Facturación Diaria).
  - Sincronización de catálogos del SIN.
  - Manejo de eventos significativos (contingencia).

### B. Gestión Bimonetaria de Alta Precisión

- **Dualidad Local:** Manejo simultáneo de Bolivianos (BOB) y Dólares (USD).
- **Diferencial Cambiario:** Automatización del cálculo de diferencia de cambio para activos y pasivos.
- **Precisión:** Uso de `BIGINT` con un factor de escala de 6 decimales para evitar errores de redondeo.

### C. Normativa Laboral (MTEPS)

- **Bono de Antigüedad:** Cálculo automático basado en la escala legal y el Salario Mínimo Nacional (SMN).
- **Planillas Mensuales:** Generación de formatos compatibles con la Oficina Virtual de Trámites (OVT) del Ministerio de Trabajo.
- **Aportes:** Integración con las tasas de la Gestora Pública y aportes patronales.

### D. Localización Tributaria

- **Impuestos:** Configuración nativa de IVA (13%), IT (3%) e IUE (25%).
- **Retenciones:** Gestión de retenciones por bienes y servicios según ley.

---

## 2. Análisis de Costos de Facturación (Terceros)

Para la integración de facturación electrónica a través de APIs certificadas, se identifican los siguientes costos base:

| Concepto                          | Costo Estimado (BOB) | Frecuencia             |
| :-------------------------------- | :------------------- | :--------------------- |
| **Activación / Setup**            | Bs. 2,800            | Pago Único             |
| **Suscripción API (Nivel Medio)** | Bs. 250 - 450        | Mensual                |
| **Factura Adicional**             | Bs. 0.20 - 0.50      | Por unidad (excedente) |

_Nota: Durante el desarrollo se utilizará el entorno "Sandbox" el cual es gratuito._

---

## 3. Modelo de Negocio y Monetización

Se propone un modelo SaaS (Software as a Service) con tres niveles de suscripción:

### Niveles de Precios Sugeridos

1.  **Nivel Emprendedor ($25 USD / ~175 BOB):**
    - Orientado a negocios unipersonales.
    - 1 Sucursal, 2 Usuarios, Facturación Ilimitada.
2.  **Nivel Crecimiento ($60 USD / ~420 BOB):**
    - Orientado a PyMEs con inventario.
    - Multi-sucursal, Gestión de Inventario, Ventas POS, 5 Usuarios.
3.  **Nivel Corporativo ($150+ USD / ~1,000+ BOB):**
    - Orientado a empresas consolidadas.
    - Módulo de Planillas RRHH, Auditoría Avanzada, Usuarios Ilimitados.

### Estrategia de Cobro

- **Costo de Implementación (Setup):** Cobrar entre Bs. 1,000 y Bs. 2,000 por la configuración inicial y capacitación.
- **Suscripción Mensual:** Se recomienda cobrar un monto "Todo Incluido" que cubra tanto el ERP como el costo de la API de facturación.
- **Descuento Anual:** Ofrecer un 20% de descuento por pago adelantado de 12 meses.

---

## 4. Recomendaciones Arquitectónicas

1.  **Módulo Fiscal Desacoplado:** Crear un microservicio o módulo independiente en NestJS para la facturación. Esto permite cambiar de proveedor de API sin afectar el resto del sistema.
2.  **Feature Flags:** Implementar una lógica en la base de datos que habilite o deshabilite módulos según el plan (tenant_id) contratado por el cliente.
3.  **Velocidad como Diferenciador:** Utilizar la rapidez de Bun y Angular 20 (Signals) para ofrecer una experiencia de usuario superior a los sistemas actuales en Bolivia.
