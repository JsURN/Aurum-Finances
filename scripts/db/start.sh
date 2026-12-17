#!/bin/bash
set -eu
# Os bind mounts 0600 pertencem ao usuário do host. Só as cópias em tmpfs
# precisam ser legíveis pelo usuário mysql da imagem.
umask 077
for name in app root probe; do
  value=$(<"/run/secrets/$name")
  [[ "$value" =~ ^[0-9a-f]{64}$ ]] || exit 1
  printf '%s' "$value" > "/run/aurum/$name"
done
printf '[client]\nuser=%s_probe\npassword=%s\ndatabase=%s\n' "$MYSQL_DATABASE" "$(< /run/aurum/probe)" "$MYSQL_DATABASE" > /run/aurum/probe.cnf
unset value
chown -R mysql:mysql /run/aurum
exec docker-entrypoint.sh "$@"
