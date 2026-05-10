# Cierre de Periodo y Ejercicio

## Cierre de Mes

El contador cierra el mes con `close:period`:
- Asientos del mes no se pueden editar
- Mes cerrado = solo lectura

Para corregir: crear asiento de ajuste en mes siguiente.

## Cierre de Ejercicio (Anual)

Al final del año:
1. Crear asiento de cierre: cerrar todas las cuentas de ingresos/gastos a resultado
2. El resultado (utilidad/pérdida) va a patrimonio

### Asiento de Cierre

```
DEBE: todas las cuentas de GASTOS (a resultados)
DEBE: todas las cuentas de INGRESOS (a resultados)
HABER: 3.1.01 Resultados del Ejercicio
```

## Reversión de Cierre

Si se descubre error después de cierre:
- Crear asiento de reversión en el periodo abierto
- No modificar periodo cerrado

## Reapertura de Periodo

Solo `OWNER` puede reabrir un periodo cerrado:
- Requiere理由 documentada
- Se loguea en auditoría

## Bloqueo de Periodos

El sistema permite bloquear periodos futuros (ej: mes siguiente aún no iniciado) para evitar asientos anticipados.