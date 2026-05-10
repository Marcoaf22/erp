# Data Export — Exportación y Respaldo

## Exportación Total (Botón de Pánico)

El OWNER puede descargar un archivo JSON/CSV con TODA la base de datos de su empresa:
- Productos, clientes, ventas
- Asientos contables
- Configuraciones

**No es un reporte** — es el respaldo completo en bruto para que el cliente sienta soberanía sobre sus datos.

## Backups Manuales

El ADMIN puede generar un backup manual en cualquier momento:
- Formato: ZIP con JSON estructurado
- Incluye: todas las tablas + attachments

## Diferencia con Reportes

| Concepto | Descripción |
|----------|-------------|
| Reporte | Resumen (ej: "Ventas por mes") |
| Exportación Total | El "alma" del negocio — datos crudos |

## Scheduling (Futuro)

- Backup diario automático
- Retención: últimos 30 backups

## Restore

El sistema permite importar un backup para restaurar datos:
- Validación de formato
- Restauración completa o parcial por módulo