#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." # .env and data/ belong in the project, wherever this is run from

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo ""
echo "  ███╗   ███╗███████╗██████╗ ██╗██████╗ ██╗ █████╗ ███╗   ██╗"
echo "  ████╗ ████║██╔════╝██╔══██╗██║██╔══██╗██║██╔══██╗████╗  ██║"
echo "  ██╔████╔██║█████╗  ██████╔╝██║██║  ██║██║███████║██╔██╗ ██║"
echo "  ██║╚██╔╝██║██╔══╝  ██╔══██╗██║██║  ██║██║██╔══██║██║╚██╗██║"
echo "  ██║ ╚═╝ ██║███████╗██║  ██║██║██████╔╝██║██║  ██║██║ ╚████║"
echo "  ╚═╝     ╚═╝╚══════╝╚═╝  ╚═╝╚═╝╚═════╝ ╚═╝╚═╝  ╚═╝╚═╝  ╚═══╝"
echo ""
echo "  Network Latency Monitor — Setup"
echo ""

# 1. Check Node.js >= 22
if ! command -v node &>/dev/null; then
  echo -e "${RED}Error: Node.js is not installed.${NC}"
  exit 1
fi

NODE_VER=$(node -e "process.exit(parseInt(process.version.slice(1).split('.')[0]) >= 22 ? 0 : 1)" 2>/dev/null && echo "ok" || echo "fail")
if [[ "$NODE_VER" != "ok" ]]; then
  echo -e "${RED}Error: Node.js >= 22 is required. Found: $(node --version). On an existing install, scripts/upgrade.sh upgrades Node for you.${NC}"
  exit 1
fi
echo -e "${GREEN}✓ Node.js $(node --version)${NC}"

if ! command -v npm &>/dev/null; then
  echo -e "${RED}Error: npm is not installed.${NC}"
  exit 1
fi
echo -e "${GREEN}✓ npm $(npm --version)${NC}"

# 2. npm install
echo ""
echo "Installing dependencies..."
npm ci # exactly what package-lock.json pins
echo -e "${GREEN}✓ Dependencies installed${NC}"

# 3. Create .env if missing
if [[ ! -f .env ]]; then
  (umask 077; cp .env.example .env)
  echo -e "${GREEN}✓ .env created${NC}"
  echo -e "${YELLOW}⚠ Review .env (ADMIN_HOST, TRUST_CF_HEADERS) before exposing anything${NC}"
fi

chmod 600 .env # holds SESSION_SECRET and METRICS_TOKEN

# Never leave the placeholder (or an empty) secret in place, including in a .env copied by hand.
# Nothing can have been encrypted with it: two-factor setup refuses to run until it is changed.
if ! grep -q '^SESSION_SECRET=' .env; then printf '\nSESSION_SECRET=\n' >> .env; fi
if grep -qE '^SESSION_SECRET=["'\'']?(changeme.*)?["'\'']?$' .env; then
  SECRET=$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))")
  sed -i "s|^SESSION_SECRET=.*|SESSION_SECRET=${SECRET}|" .env
  echo -e "${GREEN}✓ Generated a random SESSION_SECRET${NC}"
fi

# 4. Run migrations
echo ""
echo "Running database migrations..."
node scripts/migrate.js
echo -e "${GREEN}✓ Database migrated${NC}"

# 5. Seed?
echo ""
read -rp "Seed example targets? (y/n): " SEED_ANSWER
if [[ "$SEED_ANSWER" =~ ^[Yy]$ ]]; then
  node scripts/seed.js
  echo -e "${GREEN}✓ Example targets seeded${NC}"
fi

# 6. Create initial admin user
echo ""
echo "Create initial admin user:"
node scripts/create-admin.js

# 7. Build Vite apps
echo ""
echo "Building public frontend..."
npm run build --workspace=apps/public
echo -e "${GREEN}✓ Public frontend built${NC}"

echo "Building admin frontend..."
npm run build --workspace=apps/admin
echo -e "${GREEN}✓ Admin frontend built${NC}"

# 8. Where the admin UI will answer (loopback unless ADMIN_HOST says otherwise)
ADMIN_URL_HOST=$(node -e "require('dotenv').config({ quiet: true }); process.stdout.write(process.env.ADMIN_HOST || '127.0.0.1')")

echo ""
echo -e "${GREEN}✅ Meridian setup complete${NC}"
echo ""
echo "  Public UI:  http://localhost:3001"
echo "  Admin UI:   http://${ADMIN_URL_HOST}:3002"
echo ""
echo "  Start with: pm2 start ecosystem.config.js"
echo "  Save PM2:   pm2 save && pm2 startup"
echo ""
