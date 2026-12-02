# Feedback del sitio por Telegram

Registro automático de dudas y sugerencias enviadas por Telegram al bot de
Ouroboros. Cada entrada la escribe `scripts/telegram-bot/bot.mjs`; la respuesta
la genera el perfil headless de DeepSeek Harness con el repo como contexto.

## Cómo revisarlo

En una sesión de DSH:

> "Lee `docs/feedback/telegram.md`, agrupa lo que siga en estado **nueva**,
> prioriza y propón cambios; si algo está claro, créalo como tarea en `odd/tasks`."

## Estados sugeridos

- **nueva**: recién registrada.
- **en análisis**: Carlos la está revisando.
- **hecha**: aplicada al sitio (anotar commit).
- **descartada**: no se hará (anotar motivo).

Al cerrar un lote, actualiza el estado en la entrada correspondiente.

---

<!-- Las entradas nuevas se agregan al final -->

## 10/11/2026, 15:15:54 · chat 796411957

- **Canal:** texto
- **Mensaje:** qué vendes?
- **Respuesta:** Vendemos productos personalizados y con diseños de anime y cultura pop: - **Playeras y sudaderas** estampadas, de catálogo o personalizadas - **Tazas sublimadas** y otros sublimados (playmats, mousepads) - **Termos con grabado láser** - **Velas** - **Productos Cricut** (vinil de corte, stickers) - **Impresiones 3D** También puedes pedir un **encargo especial**. El pedido se arma en la tienda, se confirma por WhatsApp y se paga ahí (anticipo y liquidación); no hay pago en línea. ¿Te muestro alguna categoría en particular?
- **Estado:** nueva

## 10/11/2026, 15:22:25 · chat 796411957

- **Canal:** texto
- **Mensaje:** en la pagina web como puedo agregar un nuevo pedido?
- **Respuesta:** Desde la tienda: 1. Entra al catálogo, abre un producto y elige color, talla, cantidad y personalización (si aplica). 2. Da **Agregar al carrito**. 3. En el carrito, toca **Continuar con mi pedido**. 4. Llena tus datos: nombre, WhatsApp de 10 dígitos, método de entrega, dirección (si aplica), cupón y notas. 5. Da **Hacer mi pedido**. Se genera tu folio `OUR-AAMM-NNNN` y queda en estado Pendiente. 6. En la pantalla de éxito, usa **Enviar pedido por WhatsApp** para mandarlo y acordar el anticipo. No hay pago en línea: todo se confirma por WhatsApp. Si es diseño propio, usa **Encargos especiales**.
- **Estado:** nueva

## 10/11/2026, 15:23:29 · chat 796411957

- **Canal:** texto
- **Mensaje:** como administrador como puedo agregar un pedido nuevo manualmente
- **Respuesta:** Sí, desde el panel: 1. Entra a **/admin/pedidos** (o "Pedidos" en el menú) y toca **Nuevo pedido manual**, arriba a la derecha. 2. **Tipo y productos:** elige producto del catálogo o captura una línea libre (nombre, precio, color, talla, cantidad); si es encargo, describe la solicitud. 3. **Cliente y entrega:** nombre, WhatsApp, método de entrega y dirección. Puedes buscar un cliente reciente para autocompletar. 4. **Totales y anticipo:** descuentos, personalización, envío y anticipo requerido. 5. **Estado inicial y pago:** Pendiente, Esperando anticipo o Confirmado. Para dejarlo Confirmado debes registrar un pago inicial tipo Anticipo. Al guardar se genera el folio y te lleva al detalle del pedido.
- **Estado:** nueva
