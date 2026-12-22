#!/usr/bin/env bash
# Обновление сервера:  sudo bash /opt/last-gates/server/update.sh
# Берём код из GitHub (локальные правки в файлах репозитория заменяются версией из GitHub;
# данные игроков лежат в /var/lib/last-gates и не затрагиваются).
# Если GitHub недоступен — скачиваем server.js через зеркало jsDelivr.
set -uo pipefail
APP=/opt/last-gates
if timeout 30 git -C "$APP" fetch -q origin main && git -C "$APP" reset -q --hard origin/main; then
  echo "Обновлено из GitHub: $(git -C "$APP" log -1 --format='%h %s')"
else
  echo "GitHub недоступен, качаю через зеркало jsDelivr…"
  curl -fsS --max-time 20 "https://purge.jsdelivr.net/gh/MozlanLLC/last-gates@main/server/server.js" >/dev/null || true
  sleep 2
  TMP=$(mktemp --suffix=.js)
  if curl -fsSL --max-time 60 "https://cdn.jsdelivr.net/gh/MozlanLLC/last-gates@main/server/server.js" -o "$TMP" && node --check "$TMP"; then
    install -m 644 "$TMP" "$APP/server/server.js"; echo "Обновлено через зеркало"
  else
    echo "!! Не удалось скачать обновление"; rm -f "$TMP"; exit 1
  fi
  rm -f "$TMP"
fi
# старое ежедневное копирование теряло последние данные; теперь цельные копии делает сам сервер (backups/)
rm -f /etc/cron.daily/last-gates-backup
systemctl restart last-gates
sleep 1
systemctl --no-pager --lines=3 status last-gates
