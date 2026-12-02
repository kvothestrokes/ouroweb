# Feedback del sitio (Telegram → DSH)

Canal para que la esposa de Carlos mande dudas y sugerencias de la tienda por
Telegram (texto o audio). El bot las responde con el contexto del repo y las
registra en `docs/feedback/telegram.md` para convertirlas en cambios después.

- Código e instalación: `scripts/telegram-bot/` (README con requisitos, token,
  audio opcional, launchd y operación).
- Configuración y token: `~/.ouroboros/.env` (fuera del repo, permisos 600).
- Registro: `docs/feedback/telegram.md`.
- Plan y estado: `odd/tasks/telegram-feedback.md`.

Para revisar pendientes, pide en una sesión normal de DSH:

> "Lee `docs/feedback/telegram.md`, agrupa lo que siga en estado nueva, prioriza
> y propón cambios; si algo está claro, créalo como tarea en `odd/tasks`."
