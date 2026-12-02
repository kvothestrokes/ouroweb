# Telegram → DSH: feedback del sitio

Objective: que la esposa de Carlos revise la tienda y mande dudas o sugerencias por Telegram (texto o audio), recibiendo respuesta con el contexto del proyecto y dejando un registro en el repo para convertirlas en cambios después. Status: **done** (MVP listo; pendiente token y prueba real). Delivery: `ask-on-risk`. Test runner: `node --check`, `bash -n`, `npx prettier --check`.

## Specs

- S1 — "quisiera crear una infraestructura con deepseek harness y telegram en la que mi esposa checa la pagina de ouroweb y envíe sugerencias o dudas de mejora a traves de telegras ya sea en audio o texto y estas dudas sean respondidas o las sugerencias sean guardadas y analizadas para hacer los cambios posteriormente".
- S2 — "dime si es posible y cómo podemos hacerlo de la manera más sencilla simplificando el proceso y no haciendo sobreingeniería".
- S3 — "dime cuando necesites el token de telegram y dejalo en el .env para que yo solo lo llene".

## Architecture & Key Decisions

- **Puente por CLI headless, sin plugin**: DSH 0.2.2-rc.1 trae `dsh --profile headless "<tarea>"` (una ejecución por mensaje, sin GUI ni puertos). No se escribe un plugin de Telegram ni se expone la GUI.
- **Sin base de datos**: el registro es `docs/feedback/telegram.md` (append-only) y el estado operativo vive en `~/.ouroboros/` (offset de Telegram, historial corto, lock).
- **El bot escribe; el agente no**: el subproceso headless arranca con un entorno mínimo (sin el token) y el bot hace el registro y el envío. Los cambios al sitio se hacen después, con aprobación.
- **Audio local**: Telegram entrega OGG/Opus; `ffmpeg` a WAV 16 kHz y `whisper.cpp` (`ggml-small`, español). Sin modelo, el bot pide texto.
- **Config fuera del repo**: `~/.ouroboros/.env` con permisos 600; never in git. Instalación con LaunchAgent para que arranque solo.
- **Allowlist opcional (decisión 2026-11-10)**: `TELEGRAM_ALLOWED_CHAT_IDS` vacío = atiende cualquier chat; para evitar abuso se agrega un tope de 20 mensajes por chat por hora (`TELEGRAM_MAX_MESSAGES_PER_HOUR`).
- **Sin n8n, sin webhooks, sin Supabase**: long polling de Telegram; cero infraestructura extra.

## Tasks

| ID  | Specs | Route  | Status  | Evidence                                                                                                               |
| --- | ----- | ------ | ------- | ---------------------------------------------------------------------------------------------------------------------- |
| T1  | S1–S3 | inline | done    | `scripts/telegram-bot/bot.mjs` (texto, audio, allowlist, registro, llamada a DSH headless, lock, reintentos)           |
| T2  | S3    | inline | done    | `scripts/telegram-bot/install.sh` (crea `~/.ouroboros/.env` 600 y LaunchAgent); `bot.mjs` deduce el repo desde su ruta |
| T3  | S1    | inline | done    | `docs/feedback/telegram.md` + `scripts/telegram-bot/README.md` (operación y revisión con DSH)                          |
| T4  | S1–S3 | inline | pending | Requiere token de @BotFather y una prueba real desde Telegram (texto y audio)                                          |

Route evidence: una sola unidad secuencial (script + instalador + docs); riesgo bajo: no toca código de la tienda ni la base de datos.

## Log

- L1 (2026-11-10, user): "quisiera crear una infraestructura con deepseek harness y telegram…" — se propone arquitectura mínima y se confirma que DSH trae perfil headless de una ejecución.
- L2 (2026-11-10, user): "dale dime cuando necesites el token de telegram y dejalo en el .env para que yo solo lo llene" — se implementa MVP; falta token y prueba real.
- L3 (2026-11-10, user): "el TELEGRAM_ALLOWED_CHAT_IDS podemos omitirlo y que reciba de todos los chat" — allowlist pasa a opcional (modo abierto) con tope de 20 mensajes/hora por chat para proteger el consumo de DSH.
- L4 (2026-11-10, user): "como puedo monitorear, revisar costes de los tokens que consume" — se agrega medición por mensaje leyendo `tokenUsage` de la proyección de sesión de DSH, comando `/uso` y reporte CLI con coste estimado opcional.
- L5 (2026-11-10, user): "optimiza el prompt del bot y el consumo general de tokens" — se desactivan herramientas e instrucciones de workspace en el perfil headless del bot, se baja el razonamiento, se recorta el prompt/historial y se mide con `--selftest`: -95% en preguntas y -97% en sugerencias.
