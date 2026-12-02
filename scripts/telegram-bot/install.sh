#!/usr/bin/env bash
# Instala (o desinstala) el bot de Telegram de Ouroboros como LaunchAgent de macOS.
#
# Uso:
#   bash scripts/telegram-bot/install.sh            # instalar / reinstalar
#   bash scripts/telegram-bot/install.sh --uninstall
#
# Requisitos: Node 22 (el del repo), DeepSeek Harness instalado.
# Opcional para audio: ffmpeg + whisper-cpp (ver README).
set -euo pipefail

LABEL="com.ouroboros.telegram-bot"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$SCRIPT_DIR/../.." && pwd)"
BOT="$SCRIPT_DIR/bot.mjs"
STATE_DIR="$HOME/.ouroboros"
ENV_FILE="$STATE_DIR/.env"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG_DIR="$HOME/Library/Logs"
DOMAIN="gui/$(id -u)"
DSH_CLI="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh"

NODE_BIN="$(command -v node || true)"
NODE_DIR="${NODE_BIN%/node}"
FFMPEG_BIN="$(command -v ffmpeg || true)"
WHISPER_BIN="$(command -v whisper-cli || true)"

if [[ "${1:-}" == "--uninstall" ]]; then
	launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
	rm -f "$PLIST"
	echo "Bot desinstalado. La configuración y el historial quedan en $STATE_DIR."
	exit 0
fi

if [[ -z "$NODE_BIN" ]]; then
	echo "ERROR: Node no está en el PATH. Instala Node 22 o abre una terminal con nvm." >&2
	exit 1
fi

echo "Repo:  $REPO"
echo "Node:  $NODE_BIN"

# ── Configuración ──────────────────────────────────────────────────────────
mkdir -p "$STATE_DIR" "$STATE_DIR/tmp" "$STATE_DIR/models"
chmod 700 "$STATE_DIR"
if [[ ! -f "$ENV_FILE" ]]; then
	cp "$SCRIPT_DIR/.env.example" "$ENV_FILE"
	echo "Creado $ENV_FILE (llena TELEGRAM_BOT_TOKEN)."
fi
chmod 600 "$ENV_FILE"

# ── Perfil headless ligero (solo para el bot) ──────────────────────────────
HEADLESS_DIR="$HOME/.dsh/profiles/headless"
PATCH_SRC="$SCRIPT_DIR/headless.patch.yml"
if [[ -x "$DSH_CLI" && -f "$PATCH_SRC" ]]; then
	"$DSH_CLI" headless --help >/dev/null 2>&1 || true # crea el perfil si no existe
	mkdir -p "$HEADLESS_DIR"
	if [[ -f "$HEADLESS_DIR/cordis.patch.yml" ]] && ! cmp -s "$PATCH_SRC" "$HEADLESS_DIR/cordis.patch.yml"; then
		cp "$HEADLESS_DIR/cordis.patch.yml" "$HEADLESS_DIR/cordis.patch.yml.bak.$(date +%Y%m%d%H%M%S)"
	fi
	cp "$PATCH_SRC" "$HEADLESS_DIR/cordis.patch.yml"
	echo "Perfil headless del bot actualizado (sin herramientas ni instrucciones del repo)."
fi

# ── LaunchAgent ────────────────────────────────────────────────────────────
mkdir -p "$(dirname "$PLIST")" "$LOG_DIR"
cat > "$PLIST" <<PLIST_EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>$LABEL</string>
	<key>ProgramArguments</key>
	<array>
		<string>$NODE_BIN</string>
		<string>$BOT</string>
	</array>
	<key>WorkingDirectory</key>
	<string>$REPO</string>
	<key>RunAtLoad</key>
	<true/>
	<key>KeepAlive</key>
	<true/>
	<key>ThrottleInterval</key>
	<integer>10</integer>
	<key>StandardOutPath</key>
	<string>$LOG_DIR/ouroboros-telegram.log</string>
	<key>StandardErrorPath</key>
	<string>$LOG_DIR/ouroboros-telegram.error.log</string>
	<key>EnvironmentVariables</key>
	<dict>
		<key>PATH</key>
		<string>$NODE_DIR:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
		<key>LANG</key>
		<string>es_MX.UTF-8</string>
	</dict>
</dict>
</plist>
PLIST_EOF

plutil -lint "$PLIST" >/dev/null
launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
launchctl bootstrap "$DOMAIN" "$PLIST"
launchctl enable "$DOMAIN/$LABEL" 2>/dev/null || true

# ── Estado de dependencias ─────────────────────────────────────────────────
echo
echo "Dependencias:"
[[ -x "$DSH_CLI" ]] && echo "  ✅ DeepSeek Harness CLI" || echo "  ❌ No encuentro $DSH_CLI"
[[ -n "$FFMPEG_BIN" ]] && echo "  ✅ ffmpeg ($FFMPEG_BIN)" || echo "  ⚠️  ffmpeg no instalado (solo necesario para audio)"
[[ -n "$WHISPER_BIN" ]] && echo "  ✅ whisper-cli ($WHISPER_BIN)" || echo "  ⚠️  whisper-cli no instalado (solo necesario para audio)"
if [[ ! -f "$STATE_DIR/models/ggml-small.bin" ]]; then
	echo "  ⚠️  Falta el modelo de voz ($STATE_DIR/models/ggml-small.bin)"
fi

echo
if grep -q '^TELEGRAM_BOT_TOKEN=$' "$ENV_FILE"; then
	echo "FALTA EL TOKEN. Edita:"
	echo "  $ENV_FILE"
	echo "y pega el token de @BotFather; luego reinicia el bot con:"
	echo "  launchctl kickstart -k $DOMAIN/$LABEL"
else
	echo "Token configurado. Logs:"
	echo "  $LOG_DIR/ouroboros-telegram.log"
	echo "  $LOG_DIR/ouroboros-telegram.error.log"
	echo "Modo abierto (TELEGRAM_ALLOWED_CHAT_IDS vacío): cualquier chat puede usarlo."
	echo "Para restringirlo, pega los ids (aparecen en el log) en ~/.ouroboros/.env y:"
	echo "  launchctl kickstart -k $DOMAIN/$LABEL"
fi
echo
echo "Para revisar el feedback: pídele a DSH que lea docs/feedback/telegram.md."
