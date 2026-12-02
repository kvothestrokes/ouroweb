# Carga masiva de playeras a `ropa` — instrucciones para el agente

Este documento es para la sesión de DeepSeek Harness que corre en la **otra computadora**
(Windows), donde están las imágenes. Se ejecuta por fases y **se detiene en cada compuerta**
(§9): no es un flujo de corrido.

- **Autoridad técnica:** el código del importador manda sobre este texto. Si algo aquí no
  cuadra con `src/lib/domain/product-import.ts` y `src/lib/domain/product.ts`, gana el código.
- **Alcance:** de la carpeta de Descargas, separar lo que **sí** es un diseño y clasificar
  **solo los diseños PNG con transparencia de anime o cultura pop** como playeras de la
  categoría `ropa`; después, subir **solo las que Carlos apruebe**. Todo lo demás se aparta,
  no se sube (§4).
- **Las plantillas de tazas no van en este lote.** Se clasifican y se dejan listas aparte para
  una carga posterior (§4.4).
- **Nada se sube sin su orden explícita.** Clasificar y generar el CSV no autoriza a subir.
  Ver §9.2, §9.4 y §12.
- **Lo que no se sabe, no se inventa.** Ver §3.

---

## 1. Objetivo y constantes de esta corrida

**Qué entra:** solo diseños `.png` con transparencia real, de tema anime o cultura pop, y de
arte plano (§4.1). Nada más. Las fotos de producto, los JPG, los PNG opacos y los temas que no
son anime ni cultura pop **no se suben**, aunque estén bonitos.

Cada producto de esta carga lleva estos valores fijos:

| Campo                           | Valor                                            | Nota                                                                                                    |
| ------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `categoria`                     | `ropa`                                           | slug exacto. Si el catálogo trae otra subcategoría de playeras, **pregunta** antes de usarla.           |
| `tipo_prenda`                   | el nombre exacto del tipo de prenda del catálogo | casi seguro `Playera`. Se compara sin acentos ni mayúsculas, pero el nombre debe existir.               |
| `tipo_imagen`                   | `mockup`                                         | **siempre**, en este lote. `foto` no se usa aquí.                                                       |
| `modo_stock`                    | `bajo_pedido`                                    | no se carga inventario en esta corrida.                                                                 |
| `activo`                        | `si`                                             | **vacío = borrador oculto.** Si se te olvida, nada aparece en la tienda.                                |
| `destacado`                     | `no`                                             |                                                                                                         |
| `colecciones`                   | vacío                                            | salvo que `catalogo.md` liste los slugs reales y el nombre encaje.                                      |
| `precio`                        | vacío                                            | la prenda hereda el precio de su tipo. Solo se escribe si el snapshot dice que el tipo no tiene precio. |
| `precio_oferta`, `oferta_hasta` | vacío                                            |                                                                                                         |

El resultado por producto es: **nombre legible + slug + categoría + tipo de prenda + diseño PNG**.
Eso es la "clasificación".

## 2. Prerrequisitos (si falta algo, detente)

En la raíz de la carpeta de trabajo debes tener:

1. `CLAUDE.md` y `docs/OUROBOROS_ECOMMERCE.md` (contexto del proyecto).
2. `src/lib/domain/product-import.ts` (reglas reales del CSV).
3. **`catalogo.md`** — volcado del catálogo vivo con: categorías (slug), tipos de prenda
   (nombre, tallas, precio normal), colores por tipo de prenda, y colecciones (slug).
   Lo genera la sesión de la Mac antes de empezar.
4. La carpeta de imágenes.

Si falta `catalogo.md`: **no empieces**. Escribe el inventario de la carpeta y pide el volcado.
Sin él, `tipo_prenda` y `colores` se inventan y el import rechaza cada fila.

## 3. Reglas de oro

1. **Ninguna subida sin orden explícita.** Clasificar, generar el CSV y empaquetar no autorizan
   a subir. Solo se sube el lote que Carlos nombre, y solo cuando lo nombre (§9.4).
2. **Solo lo aprobado.** Una imagen sin `estado=si` no entra al CSV, no entra al ZIP y no se
   sube. Nunca.
3. **Nunca inventes** colores, tipos de prenda, colecciones, precios ni slugs de categoría.
   Si un dato no está en `catalogo.md` o no se deduce de la imagen, va a `dudosas/`.
4. **Nunca edites el código del proyecto.** Aquí solo se producen archivos de salida.
5. **No corras el proyecto** (`npm run dev`, build, migraciones). No se necesita y no hay `.env`.
6. **No subas nada a ImageKit ni a Supabase** por fuera del panel (`/admin/importar`), que valida
   primero y escribe después.
7. Ninguna imagen se **recorta, reescala ni convierte** para "que quepa": si no cumple, va a
   `dudosas/` con el motivo.
8. Todo lo que decidas queda escrito en `reporte.md`. Sin excepciones.

## 4. Triaje: qué entra y qué no

La carpeta de Descargas tiene de todo. **De aquí solo salen diseños para playeras.** Primero se
separa, después se clasifica. Nada se clasifica sin pasar el triaje.

### 4.1 El único tipo admitido en este lote

Un diseño válido cumple **las cuatro** condiciones:

1. **Es `.png` de verdad.** Extensión y contenido. Un JPG renombrado a `.png` no cuenta.
2. **Tiene transparencia real.** El canal alfa tiene píxeles transparentes y el borde exterior
   de la imagen es mayormente transparente. Un PNG con fondo blanco, gris o de color **no es
   un diseño**, aunque sea PNG.
3. **Es arte plano:** el dibujo solo. Sin playera, sin taza, sin cuerpo, sin mesa, sin manos,
   sin sombra proyectada, sin fondo.
4. **Es de anime o cultura pop.** Series, películas, videojuegos, música, internet, personajes.
   Si no lo es, se excluye (§4.3).

Dimensiones: ancho entre **400 y 1600 px**. Fuera de rango se anota en `nota` y va a `dudosas/`.

### 4.2 Diseño vs. foto de producto

El error caro es subir una foto como si fuera un diseño. Señales, en orden de peso:

| Señal              | Diseño                    | Foto de producto                                         |
| ------------------ | ------------------------- | -------------------------------------------------------- |
| Extensión          | `.png`                    | `.jpg`, `.jpeg`, `.webp`, o `.png` sin alfa              |
| Borde de la imagen | transparente              | opaco, blanco, gris, mesa, pared                         |
| Contenido          | el dibujo solo            | se ve la taza, la playera, el cuerpo, la mesa            |
| Sombra o reflejo   | no                        | sí                                                       |
| Tamaño y origen    | arte a escala             | 2000 px o más, con EXIF de cámara o resize de mensajería |
| Nombre             | suele describir el diseño | `IMG_20240612_…`, `WhatsApp Image …`, `Screenshot …`     |

Casos que **confunden** y hay que resolver a mano:

- **Mockup ya armado exportado en PNG con transparencia.** Se ve la playera recortada, sin fondo.
  Tiene alfa, pero **es foto de producto**, no diseño. Es el caso que más se cuela.
- **Foto de una taza o de una playera con plantilla aplicada.** Trae diseño, pero es una foto.
  Fuera del lote.
- **Capturas de pantalla, collages, hojas de stickers, imágenes con marca de agua de otra tienda,
  dos productos en la misma imagen.** Fuera.

### 4.3 Tema: solo anime o cultura pop

Entra: personajes y escenas de anime, manga, películas, series, videojuegos, cómics, música y
memes; logos y tipografías de franquicia; fan art claramente identificable.

No entra: frases motivacionales sueltas, abstractos, florales, animalitos genéricos, stock,
texturas, plantillas de texto, marcas que no son cultura pop.

Si el tema no se decide: `tema=revisar` y a `dudosas/`. No se adivina, y no se convierte una
duda en un `si` para "no dejar la fila vacía".

### 4.4 Plantillas de tazas (otro lote, no este)

Se clasifican **y se apartan**. No entran a `productos.csv` ni al ZIP de playeras.

Señales de plantilla de taza: PNG con transparencia, **proporción ancha** (aproximadamente de
2:1 a 2.5:1), arte que envuelve —no centrado—, y a veces el nombre lo dice (`taza`, `mug`,
`wrap`, `11oz`, `15oz`). Si una plantilla también serviría para playera y la proporción es
normal, va a `diseno-playera`; la proporción ancha manda.

Salida: `plantillas-tazas.csv` con `#`, `archivo`, `nombre_propuesto`, `tema`, `ancho`, `alto`,
`nota`. Sin productos, sin ZIP, sin import. Se cargan en otra corrida, con sus propias reglas.

### 4.5 Árbol de decisión

Aplica el primer caso que cumpla y anota el `destino`:

1. ¿No es PNG, o no tiene transparencia real? → `foto-producto` si es foto; `excluida` si no.
2. ¿Se ve una taza, una playera, una persona o una mesa? → `foto-producto`.
3. ¿Es proporción ancha tipo taza (2:1 a 2.5:1)? → `plantilla-taza`.
4. ¿El tema no es anime ni cultura pop? → `excluida`.
5. ¿Ancho menor a 400 px o mayor a 1600 px, o el tema es dudoso? → `dudosas/`.
6. Todo lo demás → `diseno-playera`. **Solo estos llegan a `productos.csv`.**

### 4.6 Clasificar el diseño que sí entra

- `tipo_imagen=mockup` siempre. En este lote `fotos` va **siempre vacía**.
- El PNG va en `diseno_oscura` (versión para prenda oscura: tinta clara).
- Si hay versión para prenda clara (tinta oscura, mismo dibujo), va en `diseno_clara`.
- Si el dibujo funciona igual en claro y oscuro, **basta `diseno_oscura`**: las prendas claras
  caen a esa misma versión como respaldo. No dupliques el archivo.
- `diseno_nombre`: nombre corto del diseño (ej. `Guts rojo`). Si se omite, se usa el del producto.

## 5. Nombre, slug y archivos

Para cada producto importable:

1. **`nombre`** — legible para el cliente, máximo **80 caracteres**. Sin ruta, sin extensión,
   sin `_guiones_bajos`, sin "copia". Ejemplo: `Berserk Guts Rojo`.
2. **`slug`** — `nombre` en minúsculas, sin acentos ni ñ, separado por guiones.
   Debe ser único en todo el lote y no existir ya en la tienda.
   Ejemplo: `berserk-guts-rojo`.
3. **Nombre de archivo** = `<slug>.png`. ASCII puro: **sin acentos, sin ñ, sin espacios,
   sin mayúsculas**. El emparejamiento ignora mayúsculas y normaliza Unicode; un nombre con
   acentos escrito en distinta forma (NFD vs NFC) es el error más común y silencioso.
4. **Un nombre de archivo = una imagen** en todo el paquete. Dos imágenes con el mismo nombre
   en carpetas distintas rompen la carga (`Hay dos imágenes llamadas …`). El renombrado a
   slug lo evita por construcción.
5. **Una imagen no se reutiliza en dos productos** con distinto `nombre`, salvo que sea el
   mismo diseño sobre dos productos: entonces se repite el mismo archivo y el mismo
   `diseno_nombre`, y el importador lo sube una sola vez.

## 6. Escribir `productos.csv`

Este archivo **solo se genera en la Fase B** (§9.3), a partir de las filas con `estado=si` de
`clasificacion.csv`. `nombre` sale de `nombre_final` (o de `nombre_propuesto` si quedó vacío) y
`slug` de `slug_propuesto`.

Archivo **UTF-8**, una sola línea de encabezado con estas 21 columnas (el orden no importa,
el nombre sí, y no se repiten):

```
nombre,slug,categoria,tipo_imagen,tipo_prenda,diseno_nombre,diseno_oscura,diseno_clara,diseno_existente,colores,fotos,descripcion,precio,precio_oferta,oferta_hasta,modo_stock,stock,colecciones,permite_personalizar,destacado,activo
```

Ejemplo (todas las filas de este lote son así: `mockup`, sin `fotos`):

```
Nombre,slug,categoria,tipo_imagen,tipo_prenda,diseno_nombre,diseno_oscura,diseno_clara,diseno_existente,colores,fotos,descripcion,precio,precio_oferta,oferta_hasta,modo_stock,stock,colecciones,permite_personalizar,destacado,activo
Berserk Guts Rojo,berserk-guts-rojo,ropa,mockup,Playera,Guts rojo,berserk-guts-rojo.png,,,Negro|Blanco,,,,,,,,bajo_pedido,,,si,no,si
```

Reglas de escritura:

- **Separador:** coma. Se tolera punto y coma (lo que escribe Excel en español), pero no mezcles
  los dos y cuida que ninguna descripción lleve el separador sin comillas.
- **Comillas:** un valor que contenga coma, comilla o salto de línea va entre comillas dobles,
  y las comillas internas se duplican (`""`).
- **Listas:** `colores` usa **barra vertical `|`** como separador. Nada de comas. `fotos` va
  vacía en todas las filas de este lote.
- **Colores:** cópialos **literal** de `catalogo.md` para ese tipo de prenda. Si el catálogo
  dice `Negro`, no escribas `negro`, `Black` ni `Negro oscuro`.
- **`descripcion`**: máximo 2000 caracteres. Sin precios ni promesas que no estén confirmadas.
- **`tipo_prenda`** nunca se omite: es obligatorio en toda fila `mockup`.
- **`slug` duplicado dentro del CSV** tumba la segunda fila. Verifica unicidad antes de cerrar.
- **Máximo 500 filas por CSV.** Si hay más, parte en lotes (`lote-01`, `lote-02`…).
- Los `si`/`no` aceptan `si`, `s`, `true`, `1`, `x`, `yes`; vacío = no. Cualquier otra cosa es error.

## 7. Autochequeo antes de empaquetar

Repasa y corrige en el CSV, en este orden:

- [ ] **Toda fila viene de `destino=diseno-playera` con `tema` anime o cultura pop.** Si se coló
      una foto de producto, una plantilla de taza o un PNG opaco, se saca aquí.
- [ ] Encabezado con las 21 columnas, sin repetidas ni faltantes (`nombre`, `categoria`,
      `tipo_imagen` son obligatorias).
- [ ] `tipo_imagen=mockup` en **todas** las filas; `fotos` vacía en todas.
- [ ] Cada fila `mockup` tiene `tipo_prenda`, al menos un color y `diseno_oscura` o `diseno_clara`.
- [ ] Cada archivo de diseño es **.png con transparencia real**, no un JPG renombrado ni un PNG
      con fondo.
- [ ] Cada nombre de archivo del CSV **existe** en el paquete, escrito idéntico (sin acentos,
      sin carpeta; si lleva carpeta se ignora, pero el nombre base debe coincidir).
- [ ] Ningún archivo del paquete se llama igual que otro.
- [ ] Todos los `slug` son únicos, en ASCII, y ninguno existe ya en la tienda.
- [ ] Todos los `nombre` ≤ 80 caracteres; `descripcion` ≤ 2000.
- [ ] Todos los colores existen para ese tipo de prenda en `catalogo.md`.
- [ ] `activo=si` en todas las filas que quieras publicar.
- [ ] `precio` vacío (hereda) o numérico (`170` o `170.50`, punto decimal, sin `$` ni `MXN`).
- [ ] `precio_oferta` (si se usa) es **menor** que el precio normal, y `oferta_hasta` está en
      `AAAA-MM-DD` (que Excel no lo convierta a `31/12/2026`: deja la columna vacía).
- [ ] Ninguna fila mezcla `diseno_existente` con archivos de diseño.
- [ ] Máximo 500 filas.

## 8. Empaquetar el ZIP

Un ZIP por lote, con el CSV y las imágenes de las filas que van en él:

- **Exactamente un** `.csv` dentro del ZIP. Si metes `reporte.csv` o una copia, falla
  (`Hay más de un CSV`). El reporte va **fuera** del ZIP.
- Imágenes en la raíz o en una carpeta `imagenes/`; da igual, se indexan por nombre de archivo.
- Formatos: `png`, `jpg`, `jpeg`, `webp`. Cualquier otro se ignora en silencio.
- Límites del paquete: **≤ 2000 archivos**, **≤ 600 MB** en total, **≤ 40 MB por imagen**.
- Sin basura: `__MACOSX/`, `.DS_Store` y archivos que empiezan con `.` se descartan.
- Por fila, las imágenes deben pesar **≤ 4 MB** juntas. Si no, el panel las reduce solo
  (diseños a 1600 px PNG, fotos a 2000 px WebP); si aun así no alcanza, la fila falla con
  `Las imágenes de esta fila pesan más de 4 MB aun reducidas` → separa o reduce tú la imagen.
- No metas en el ZIP `dudosas/`, las plantillas de taza, las fotos de producto ni ninguna imagen
  que no esté en el CSV. Solo entran los PNG de las filas.

## 9. Tres fases y dos compuertas

**Nada se sube sin una orden explícita.** El agente no importa por iniciativa propia, ni siquiera
cuando todo valide y esté aprobado. Prepara, informa, y se detiene.

| Fase                           | Qué produce                                      | Qué escribe fuera de la carpeta de trabajo        |
| ------------------------------ | ------------------------------------------------ | ------------------------------------------------- |
| A — Inventario y clasificación | `clasificacion.csv`, `contacto.html`, `dudosas/` | **Nada**                                          |
| B — CSV y paquete              | `productos.csv`, `lote-01.zip`                   | **Nada**                                          |
| C — Importar                   | `resultados.md`                                  | Productos en la tienda, **solo el lote ordenado** |

### 9.1 Fase A — inventario y clasificación (sin tocar la tienda)

Recorre la carpeta y clasifica **todas** las imágenes según §4. En esta fase no existe
`productos.csv`, no existe ZIP y no se abre el panel.

Produce `clasificacion.csv`, una fila por imagen y numerada. La columna `#` es la forma de hablar
de una imagen ("la 47") sin escribir el nombre completo.

| Columna            | Quién la llena | Contenido                                                               |
| ------------------ | -------------- | ----------------------------------------------------------------------- |
| `#`                | agente         | número estable, 1..N                                                    |
| `archivo`          | agente         | nombre original, tal cual, sin ruta                                     |
| `destino`          | agente         | `diseno-playera`, `plantilla-taza`, `foto-producto` o `excluida` (§4.5) |
| `tema`             | agente         | `anime`, `cultura-pop`, `otro` o `revisar`                              |
| `nombre_propuesto` | agente         | ≤ 80 caracteres, legible. Vacío en las `excluida`                       |
| `slug_propuesto`   | agente         | ASCII, único. Vacío en las `excluida`                                   |
| `tipo_prenda`      | agente         | del catálogo, literal. Solo en `diseno-playera`                         |
| `colores`          | agente         | del catálogo, literal, separados por `                                  | `. Solo en `diseno-playera` |
| `confianza`        | agente         | `alta`, `media` o `baja`                                                |
| `nota`             | agente         | una línea: por qué ese destino o qué le falta                           |
| `estado`           | **Carlos**     | vacío = pendiente; `si` = incluir; `no` = descartar                     |
| `nombre_final`     | **Carlos**     | opcional, si corrige el nombre propuesto                                |

Reglas de la Fase A:

- Se listan **todas** las imágenes de la carpeta, incluidas las excluidas, con su `nota`.
  Excluir también es clasificar: así se ve que se revisó y no se perdió nada.
- `estado` se entrega **vacío en todas las filas**. Pendiente nunca significa incluida.
- `confianza=baja` obliga a explicar en `nota` y a mandar la imagen a `dudosas/`.
- Solo `diseno-playera` puede llegar a `productos.csv`. `plantilla-taza`, `foto-producto` y
  `excluida` se quedan en el listado.
- `contacto.html`: cuadrícula con la miniatura, el `#` y el nombre propuesto, para revisar de un
  vistazo. Opcional pero recomendado; no sustituye a `clasificacion.csv`.
- Al terminar, **el agente se detiene** y reporta en el chat: total de imágenes; cuántas en cada
  `destino`; de los `diseno-playera`, cuántas con `tema` anime y cuántas cultura pop; cuántas
  `dudosas`; y qué datos del catálogo le faltaron.

### 9.2 Compuerta 1 — la revisión de Carlos

Carlos edita `estado` (y `nombre_final` si quiere) y avisa. El agente relee el archivo y responde:

- **aprobadas:** filas con `estado=si`
- **descartadas:** filas con `estado=no`
- **pendientes:** filas sin tocar (no se incluyen)
- **bloqueadas:** aprobadas a las que les falta un dato (color, prenda, archivo, catálogo).
  Se preguntan; **no se completan por su cuenta**, y si no hay respuesta no se incluyen.

Si una fila aprobada contradice lo que el agente propuso (otro nombre, otro tipo), manda lo que
Carlos escribió. No se "corrige" su decisión.

Sin Compuerta 1 cerrada no empieza la Fase B.

### 9.3 Fase B — `productos.csv` y el paquete (solo aprobadas)

- Solo entran filas que cumplan **las tres**: `estado=si`, `destino=diseno-playera` y
  `tema` anime o cultura pop. Nada de "ya que estaba", nada de pendientes "por si acaso", nada
  de plantillas de taza aunque estén aprobadas: van a otro lote.
- Antes de escribir el CSV, el agente publica en el chat **la lista exacta de slugs** y el total.
  Si el total no coincide con las aprobadas de ese destino, se detiene y lo dice.
- Genera `productos.csv` según §6, lo autochequea según §7 y empaqueta `lote-01.zip` según §8,
  con **solo** las imágenes de esas filas (máximo 500). `dudosas/`, las plantillas de taza y todo
  lo no aprobado queda fuera del ZIP.
- El lote se reporta como **listo, no subido**.

### 9.4 Compuerta 2 — la orden de subir

El agente se detiene y espera una orden que nombre el lote: _"sube el lote 01"_.

Antes de actuar, repite en un solo mensaje: cuántas filas, qué slugs, y qué quedó fuera. Si la
orden es ambigua ("súbelo", "adelante", "dale"), si llega antes de la Compuerta 1, o si no dice
qué lote, **pregunta**. Entusiasmo no es permiso.

### 9.5 Fase C — importar (solo ese lote)

1. Panel → **Importar productos** (`/admin/importar`), con sesión de administrador.
2. Sube el ZIP. Primero valida (dry run): no escribe nada.
3. **Cero filas en error.** Con una sola fila en error no se importa: se corrige y se regenera.
4. Importar. Va fila por fila; cada una sube sus imágenes y crea producto, diseño y mockup en el
   servidor. No hace falta nada instalado en esa computadora.
5. **No hay marcha atrás.** Si una fila falla después de otras, no re-subas el CSV: choca con
   `Ya existe un producto con el slug …`. CSV nuevo solo con las pendientes.
6. Abre 2 o 3 productos en la tienda y confirma el mockup en cada color. Si un color no tiene
   base configurada, quítalo de `colores` y anótalo.
7. Registra en `resultados.md`: fila, resultado, slug, id.

**Piloto obligatorio:** el primer lote es de 10 a 20 filas. Se revisa en la tienda y solo
entonces se sigue con el resto.

**La subida la hace Carlos en el navegador.** El agente solo la hace si él lo pide expresamente
para un lote concreto, y en ese caso se aplica igual todo lo anterior.

## 10. Errores del validador → causa → arreglo

Las filas sobre productos `foto` no aplican a este lote (aquí todo es `mockup`), pero se quedan
en la tabla porque el validador emite los mismos mensajes.

| Mensaje                                                     | Causa                                                        | Arreglo                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------- |
| `Columnas desconocidas: …`                                  | Encabezado con acentos, mayúsculas raras o columna inventada | Usa los 21 nombres exactos de §6                   |
| `Faltan columnas obligatorias: …`                           | Falta `nombre`, `categoria` o `tipo_imagen`                  | Agrégalas                                          |
| `Columnas repetidas: …`                                     | El encabezado repite una columna                             | Deja una sola                                      |
| `El CSV está mal formado: …`                                | Comillas sin cerrar                                          | Revisa las comillas                                |
| `No existe la categoría «X»`                                | Slug de categoría mal escrito                                | Usa el slug exacto de `catalogo.md` (`ropa`)       |
| `tipo_imagen debe ser «mockup» o «foto»`                    | Valor distinto o vacío                                       | Corrige; sin acentos                               |
| `No existe el tipo de prenda «X»`                           | El nombre no está en el catálogo                             | Cópialo literal de `catalogo.md`                   |
| `El color «X» no existe para …`                             | Color mal escrito o de otra prenda                           | Copia literal; verifica que sea de ese tipo        |
| `El diseño «x.png» debe ser un PNG`                         | Extensión distinta de `.png`                                 | Convierte a PNG con transparencia                  |
| `Falta el archivo «x.png» en el paquete`                    | El nombre del CSV no coincide con el del ZIP                 | Renombra o corrige el CSV (ojo con acentos)        |
| `Falta el diseño: …`                                        | Fila `mockup` sin diseño                                     | Llena `diseno_oscura` o `diseno_clara`             |
| `Usa diseno_existente o los archivos del diseño, no ambos`  | Mezcla                                                       | Deja uno                                           |
| `Los productos tipo foto no llevan diseño`                  | Fila `foto` con columnas de diseño                           | Límpialas                                          |
| `Los productos tipo foto necesitan al menos una foto`       | `fotos` vacío                                                | Agrega el archivo                                  |
| `Máximo 8 fotos por producto`                               | Demasiadas                                                   | Recorta la lista                                   |
| `Elige al menos un color.`                                  | `mockup` sin `colores`                                       | Agrega al menos uno                                |
| `La descripción es muy larga (máximo 2000 caracteres)`      | Texto largo                                                  | Recorta                                            |
| `Escribe el nombre del producto.`                           | `nombre` vacío o > 80                                        | Corrige (≤ 80)                                     |
| `Revisa el precio.`                                         | Texto no numérico                                            | `170` o `170.50`, sin símbolos                     |
| `La oferta debe ser menor que el precio normal`             | Descuento mal calculado                                      | Baja `precio_oferta`                               |
| `Revisa la fecha de fin de la oferta.`                      | Formato distinto de `AAAA-MM-DD`                             | Corrige o vacía                                    |
| `Escribe el precio de oferta o quita la fecha.`             | Fecha sin precio                                             | Igual                                              |
| `Para cargar stock pon modo_stock = stock.`                 | `stock` con `bajo_pedido`                                    | Usa `bajo_pedido` y vacía `stock`                  |
| `Revisa la columna stock: …`                                | Formato `color:talla=cantidad`                               | Corrige o vacía                                    |
| `modo_stock debe ser «stock» o «bajo_pedido»`               | Otro valor                                                   | `bajo_pedido`                                      |
| `colores solo aplica cuando el producto tiene tipo_prenda.` | Colores sin prenda                                           | Agrega `tipo_prenda`                               |
| `No existe la colección «X»`                                | Slug inventado                                               | Vacía la columna                                   |
| `Ya existe un producto con el slug «X»`                     | Choca con la tienda o con un lote ya importado               | Cambia el slug, o sáltate la fila si ya se importó |
| `El slug «X» se repite: ya lo usa la línea N`               | Duplicado en el mismo CSV                                    | Renombra uno                                       |
| `Hay dos imágenes llamadas «x»`                             | Mismo nombre en dos carpetas                                 | Renombra una                                       |
| `Hay más de un CSV`                                         | CSV extra en el ZIP                                          | Deja solo `productos.csv`                          |
| `Sube un solo ZIP por carga`                                | Dos ZIP seleccionados                                        | Uno a la vez                                       |
| `No pudimos abrir el ZIP`                                   | ZIP dañado o contraseña                                      | Vuelve a comprimirlo                               |
| `El ZIP es demasiado grande (…)`                            | > 2000 archivos, > 600 MB o > 40 MB por imagen               | Parte en lotes                                     |
| `Las imágenes de esta fila pesan más de 4 MB aun reducidas` | Filo demasiado pesado                                        | Reduce o separa                                    |
| `No pudimos leer la fila`                                   | CSV con comillas sin cerrar                                  | Revisa las comillas                                |

## 11. Entregables por fase

Al terminar la **Fase A** (y detenerse):

```
clasificacion.csv        # TODAS las imágenes con destino y tema, estado=pendiente
plantillas-tazas.csv     # las plantillas de taza apartadas, para otro lote
contacto.html            # miniaturas numeradas para revisar de un vistazo
dudosas/                 # imágenes no clasificables, con su motivo
```

Al cerrar la **Fase B** (y detenerse):

```
productos.csv            # SOLO filas estado=si + destino=diseno-playera + tema anime/cultura pop
lote-01.zip              # SOLO las imágenes de esas filas
reporte.md               # ver abajo
```

Al terminar la **Fase C**:

```
resultados.md            # fila → resultado → slug → id
```

`reporte.md` debe traer: total de imágenes encontradas; cuántas en cada `destino`
(`diseno-playera`, `plantilla-taza`, `foto-producto`, `excluida`, `dudosas`); de las de
`diseno-playera`, cuántas son anime y cuántas cultura pop; cuántas aprobadas, descartadas y
bloqueadas; la tabla `# → archivo → destino → tema → nombre → estado`; los valores del catálogo
usados (`tipo_prenda`, colores) con la fuente; y lo que quedó pendiente por decisión humana.

## 12. Prohibido

- **Subir por iniciativa propia.** Ni al detectar que todo valida, ni "para adelantar", ni con
  todo aprobado. Se espera la orden de §9.4.
- **Incluir algo que no esté en `estado=si`**, ni en el CSV, ni en el ZIP, ni en el lote.
- **Meter en el lote de playeras algo que no sea un diseño PNG con transparencia.** Ni fotos de
  producto, ni mockups ya armados, ni JPG, ni PNG con fondo, ni plantillas de taza.
- **Subir plantillas de tazas en esta corrida.** Se listan y se esperan a su propio lote.
- Interpretar "ok", "súbelo" o un silencio como permiso para subir otro lote.
- Inventar colores, prendas, colecciones, precios o categorías.
- Adivinar el tema para no dejar la fila vacía: si no es claramente anime o cultura pop, va a
  `dudosas/`.
- Renombrar o mover imágenes originales de la carpeta fuente: se trabaja sobre **copias**.
- Subir imágenes a ImageKit por fuera del panel.
- Re-subir un CSV con filas ya importadas.
- Tocar `.env`, migraciones, `node_modules` o cualquier archivo de `src/`.
- Editar este documento o el código para "hacerlo pasar".
