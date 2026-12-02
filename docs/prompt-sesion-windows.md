# Prompt para la sesión de Windows

Mensaje para la sesión de DeepSeek Harness que corre en la computadora donde están las imágenes.
La especificación completa es [importacion-playeras.md](importacion-playeras.md): el prompt solo
arranca, no la resume.

Antes de pegarlo, cambia las dos rutas.

---

## 1. Arranque (Fase A: solo clasificar)

```
Repo: C:\Users\<tú>\ouroweb
Imágenes: C:\Users\<tú>\Downloads

Lee docs/importacion-playeras.md completo y ejecuta SOLO la Fase A.

Entra únicamente: .png con transparencia real, arte plano, de tema anime o cultura pop.
Todo lo demás se lista pero NO entra, aunque traiga diseño: fotos de taza o de playera, mockups
ya armados, png con fondo, jpg, capturas, memes sueltos, y lo que no sea anime o cultura pop.

Las plantillas de tazas (png transparente, proporción ancha 2:1 a 2.5:1) van aparte en
plantillas-tazas.csv: no se suben en este lote.

No subas nada, no generes productos.csv, no comprimas ningún ZIP. Si falta catalogo.md, clasifica
igual con tipo_prenda y colores vacíos y dímelo.

Entrega: clasificacion.csv (todas las imágenes, columna estado vacía), plantillas-tazas.csv,
contacto.html, dudosas/ y reporte.md. Después detente y repórtame los conteos por destino.
```

## 2. Compuerta 1 (después de marcar `estado`)

```
Revisé clasificacion.csv. Genera productos.csv y lote-01.zip solo con estado=si,
destino=diseno-playera y tema anime o cultura pop. Publícame slugs y total antes de escribirlos.
No subas nada.
```

## 3. Compuerta 2 (la orden de subir)

```
Sube el lote 01. Confirma filas y slugs, valida cero errores, importa y escribe resultados.md.
```

---

## Notas

- Aprobar por número también sirve: _"las 12, 40 y 61 sí; el resto no"_.
- Si propone "dejar todo listo y subirlo", la respuesta es no: la orden es por lote.
- Con `catalogo.md` el arranque se desbloquea; sin él, la Fase A corre pero la B se detiene.
