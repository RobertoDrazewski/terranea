#!/bin/bash
# Levanta Terranea en la computadora, con pagos simulados
cd "$(dirname "$0")" || exit 1

if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=13)?0:1)' 2>/dev/null; then
  echo "Hace falta Node 22.13 o superior. Descargá el instalador .pkg desde https://nodejs.org/dist/latest-v22.x/"
  exit 1
fi

if [ ! -f .env ]; then
  clave() { node -e 'console.log(require("crypto").randomBytes(9).toString("base64url"))'; }
  cat > .env <<FIN
JWT_SECRET=$(clave)$(clave)
ADMIN_EMAIL=facundo@terranea.local
ADMIN_PASSWORD=$(clave)
PUMA_EMAIL=puma@terranea.local
PUMA_PASSWORD=$(clave)
PAGOS_SIMULADOS=true
FIN
fi

grep -q '^OPENAI_API_KEY=' .env || echo 'OPENAI_API_KEY=' >> .env
grep -q '^OPENAI_API_KEY=.' .env || echo "El chat necesita la clave: pegala en la línea OPENAI_API_KEY= del archivo .env (open -e .env) y volvé a correr este comando."

[ -d backend/node_modules ] && [ -d frontend/node_modules ] || npm run instalar || exit 1
npm run build || exit 1

echo
echo "Web:   http://localhost:3000"
echo "Panel: http://localhost:3000/panel"
echo "Usuarios y claves del panel:"
grep -E '^(ADMIN|PUMA)_' .env
echo "Para apagarlo: Ctrl+C"
echo
(sleep 2; command -v open >/dev/null && open http://localhost:3000) &
npm start
