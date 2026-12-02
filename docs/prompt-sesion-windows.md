# Prompt para la sesión de Windows

Mensaje inicial para la sesión de DeepSeek Harness que corre en la computadora donde están las
imágenes. Acompaña a [importacion-playeras.md](importacion-playeras.md), que es la especificación
y no debe resumirse en el prompt.

Antes de pegarlo, sustituye las dos rutas:

- `C:\Users\<tú>\ouroweb` → ruta de la copia del repositorio
- `C:\Users\<tú>\Pictures\<carpeta>` → ruta de la carpeta de imágenes

---

## 1. Arranque (Fase A — solo clasificar)

```
Trabajas en la copia del repositorio de Ouroboros: C:\Users\<tú>\ouroweb
Tu única tarea por ahora es la FASE A de docs/importacion-playeras.md.

Antes de tocar nada, lee en este orden:
1. CLAUDE.md
2. docs/importacion-playeras.md, completo. Es la especificación de esta tarea.
3. src/lib/domain/product-import.ts, para el formato real del CSV.
4. catalogo.md, si existe.

Carpeta de imágenes: C:\Users\<tú>\Pictures\<carpeta>

Reglas que no se negocian:
- NO subes nada, NO abres el panel, NO generas productos.csv, NO comprimes ningún ZIP.
  Esta fase termina en clasificacion.csv.
- Trabajas sobre copias: las imágenes originales no se renombran ni se mueven.
- No inventas colores, tipos de prenda ni colecciones. Si falta catalogo.md, haz solo el
  inventario y la clasificación con tipo_prenda y colores vacíos, y dímelo.
- Si el documento y el código se contradicen, gana el código y me lo avisas. No improvises.

Entrega de esta fase:
- clasificacion.csv con las columnas de la sección 9.1, numerado con #, y la columna estado
  VACÍA en todas las filas.
- contacto.html con las miniaturas numeradas.
- dudosas/ con lo que no puedas clasificar y el motivo de cada una.
- reporte.md.

Al terminar, detente y responde únicamente con: total de imágenes, cuántas mockup, cuántas
foto, cuántas dudosas, qué datos del catálogo te faltaron, y las filas de confianza baja.
No pidas permiso para continuar: espera mi revisión.
```

## 2. Compuerta 1 (después de marcar `estado` en `clasificacion.csv`)

```
Revisé clasificacion.csv. Genera productos.csv y lote-01.zip solo con las filas estado=si,
siguiendo la sección 9.3. Antes de escribirlos, publícame la lista de slugs y el total.
No subas nada.
```

## 3. Compuerta 2 (la orden de subir)

```
Sube el lote 01. Confirma cuántas filas y qué slugs antes de hacerlo, valida cero errores,
importa y luego escribe resultados.md.
```

---

## Notas

- La Compuerta 1 también acepta aprobar por número sin editar el CSV: *"las 12, 40 y 61 sí;
  el resto no"*. Para eso está la columna `#`.
- Si la sesión de Windows pide permiso para subir o propone "dejar todo listo y subirlo", la
  respuesta es no: la orden es explícita y por lote (§9.4 y §12 del documento).
- El arranque se bloquea si falta `catalogo.md`: sin el volcado real de tipos de prenda y
  colores no hay forma de escribir un CSV que pase la validación.
