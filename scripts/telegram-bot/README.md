# Bot de Telegram → DeepSeek Harness

Canal para que la esposa de Carlos revise la tienda y mande **dudas o sugerencias**
por Telegram (texto o audio). El bot responde usando el perfil **headless** de DSH
(con el repo como contexto) y deja cada mensaje registrado en
`docs/feedback/telegram.md` para revisarlo después.

```
Telegram → bot.mjs (LaunchAgent) → dsh --profile headless "<pregunta>"
                    ↓                        ↓
      docs/feedback/telegram.md        respuesta por Telegram
```

No modifica el sitio, no abre puertos y no guarda nada en una base de datos.

## Requisitos

- Node 22 (el del repo) y DeepSeek Harness instalado.
- Un bot de Telegram: habla con **@BotFather** → `/newbot` → guarda el token.
- Credenciales para el perfil headless: DSH headless **no usa la sesión de la GUI**.
  Prueba una vez en tu Terminal:

  ```bash
  "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
    headless "responde solo: listo"
  ```

  Si falla por credenciales, pon tu llave en `~/.dsh/.env`
  (por ejemplo `DEEPSEEK_API_KEY=...`) o restaura la cuenta guardada en
  `~/.dsh/profiles/headless/cordis.patch.yml` con `credentials`, `authorization`
  y `deepseek-account` en `disabled: false`.

## Instalación

```bash
bash scripts/telegram-bot/install.sh
```

El instalador crea `~/.ouroboros/.env` (permisos 600), genera el LaunchAgent
`com.ouroboros.telegram-bot` y lo arranca.

1. Pega el token en `~/.ouroboros/.env` (`TELEGRAM_BOT_TOKEN`).
2. Reinicia: `launchctl kickstart -k gui/$(id -u)/com.ouroboros.telegram-bot`.
3. Escríbele al bot `/start`. Con `TELEGRAM_ALLOWED_CHAT_IDS` vacío **atiende a
   cualquier chat** (no hay que capturar ids). Si más adelante quieres
   restringirlo, pega los ids separados por coma y vuelve a reiniciar.

### Audio (opcional)

```bash
brew install ffmpeg whisper-cpp
mkdir -p ~/.ouroboros/models
curl -L -o ~/.ouroboros/models/ggml-small.bin \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin
```

Sin esto el bot responde "el audio no está configurado" y pide texto; el resto
funciona igual.

## Operación

| Acción                        | Cómo                                                                    |
| ----------------------------- | ----------------------------------------------------------------------- |
| Ver si corre                  | `launchctl print gui/$(id -u)/com.ouroboros.telegram-bot \| grep state` |
| Reiniciar                     | `launchctl kickstart -k gui/$(id -u)/com.ouroboros.telegram-bot`        |
| Logs                          | `~/Library/Logs/ouroboros-telegram.log` y `.error.log`                  |
| Desinstalar                   | `bash scripts/telegram-bot/install.sh --uninstall`                      |
| Probar el puente sin Telegram | `dsh --profile headless "¿Qué es Ouroboros?"`                           |

## Monitoreo de tokens y costos

El bot registra por cada mensaje los tokens reales que reporta DeepSeek Harness
(la proyección `tokenUsage` de la sesión headless) en `~/.ouroboros/usage.jsonl`:

- **En Telegram:** `/uso` → hoy, mes y último mensaje (mensajes, entrada, caché,
  salida y segundos).
- **Reporte detallado:** `node scripts/telegram-bot/usage.mjs` (`--days 7`,
  `--json`); incluye desglose por día y por chat.
- **Costo estimado (opcional):** copia `prices.example.json` a
  `~/.ouroboros/prices.json` y llena las tarifas por millón de tu proveedor. Sin
  eso solo se muestran tokens, que son exactos.
- **Cobro real:** lo define tu proveedor (OpenCode Go / DeepSeek); el bot no
  inventa precios ni reproduce su facturación.

En la app de DSH, cada respuesta trae el detalle **"Uso del turno"** (tokens,
aciertos de caché, proveedor/modelo y tok/s) y el indicador de tokens en
contexto. Eso cubre tus sesiones manuales; el canal del bot se mide aparte con
`/uso`.

### Consumo optimizado (2026-11-10)

El perfil `headless` que usa el bot está especializado: **sin herramientas** (no puede
leer archivos ni ejecutar nada), **sin instrucciones de workspace** (no carga
`CLAUDE.md`/`AGENTS.md`) y con **razonamiento bajo**. El contexto del negocio va en el
prompt, así que cada mensaje es una sola llamada corta. Medición con la misma pregunta:

| Caso                                         |                  Antes |                  Después |
| -------------------------------------------- | ---------------------: | -----------------------: |
| Pregunta simple (“¿qué vende Ouroboros?”)    | 30,379 tokens · 13.2 s | **1,513 tokens · 4.7 s** |
| Sugerencia (“pondría un botón de WhatsApp…”) | 44,610 tokens · 17.4 s | **1,421 tokens · 4.0 s** |

Antes: 4,700 tokens de herramientas + ~2,500 de instrucciones **por paso**, con 4–6 pasos.
Ahora: ~1,350 de entrada y 1 paso. `cacheRead` ya casi no aplica porque el prompt es pequeño.

Cómo ajustarlo:

- **Ampliar lo que sabe:** crea `~/.ouroboros/context.md` (máx. 6,000 caracteres) con datos
  nuevos; el bot lo usa en lugar del contexto de fábrica.
- **Medir sin Telegram:** `node scripts/telegram-bot/bot.mjs --selftest "tu pregunta"`.
- **Perfil:** la copia versionada está en `scripts/telegram-bot/headless.patch.yml` e
  `install.sh` la instala. Es exclusiva del bot: para trabajo de código usa la app de DSH
  u otro perfil (estas sesiones no cargan las reglas del repo).

## Revisar y convertir el feedback en cambios

En una sesión normal de DSH:

> "Lee `docs/feedback/telegram.md`, agrupa lo que siga en estado nueva, prioriza
> y propón un plan; si algo es claro, créalo como tarea en `odd/tasks`."

El bot solo registra y responde: los cambios al sitio se hacen después, con
aprobación, siguiendo el flujo normal del repo.

## Seguridad y límites

- **Allowlist opcional**: con `TELEGRAM_ALLOWED_CHAT_IDS` vacío el bot atiende
  cualquier chat; si lo llenas, solo esos ids. Cualquiera que conozca el
  `@usuario` puede usarlo en modo abierto.
- **Tope por chat**: `TELEGRAM_MAX_MESSAGES_PER_HOUR` (20 por defecto) limita
  cuántas veces puede lanzarse el agente desde un mismo chat.
- El token vive en `~/.ouroboros/.env` (fuera del repo, permisos 600) y **no** se
  pasa al agente: el subproceso headless arranca con un entorno mínimo.
- El agente corre con el repo como directorio de trabajo, así que puede leer
  `AGENTS.md`, el spec y el código; se le instruye a no modificar archivos ni
  revelar secretos, pero es una barrera de prompt, no un sandbox de escritura.
- Una ejecución de DSH por mensaje (~15–40 s). Si la Mac duerme, el bot no
  responde hasta que despierte; Telegram conserva los mensajes pendientes (24 h).
- El archivo de feedback se agrega al repo: si no quieres ruido en `git status`,
  decide si lo commiteas por sesión o lo agregas a `.gitignore`.
