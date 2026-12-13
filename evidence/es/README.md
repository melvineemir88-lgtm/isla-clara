# Comprobantes en español

Cada archivo corresponde a una consulta sobre la misma imagen. El [registro completo](output.json) reúne las seis preguntas con sus resultados de verificación y cita.

Después de instalar las dependencias, prueba este límite desde la raíz del proyecto.

```sh
node read.mjs 2026-12-13 420 es
node read.mjs 2026-12-13 421 es
```

Con 420 segundos de retraso alcanzas el R9 en el instante de su salida. Con 421 segundos ya no queda una conexión en los horarios del ejemplo. Abre el explorador de la raíz para ver las filas que explican la diferencia.
