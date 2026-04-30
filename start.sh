set -euo pipefail

cd /home/container 2>/dev/null || true
if [ -f "/home/container/package.json" ]; then
  cd /home/container
fi

PORT_VALUE="${PORT:-}"
if [ -z "${PORT_VALUE}" ]; then PORT_VALUE="${SERVER_PORT:-}"; fi
if [ -z "${PORT_VALUE}" ]; then PORT_VALUE="${APP_PORT:-}"; fi
if [ -z "${PORT_VALUE}" ]; then PORT_VALUE="3000"; fi

export NODE_ENV=production

mkdir -p public/uploads

if [ ! -d "node_modules" ]; then
  if [ -f "package-lock.json" ]; then
    npm ci
  else
    npm install
  fi
fi

npx prisma generate
npx prisma migrate deploy

npm run build
npm run start -- -p "${PORT_VALUE}"
