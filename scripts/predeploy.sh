#!/bin/sh
# Pre-deploy en Railway: migraciones y, si CARGAR_DEMO=1, datos de ejemplo (idempotente).
set -e
node scripts/migrar.mjs
node scripts/admins.mjs
if [ "$CARGAR_DEMO" = "1" ]; then node scripts/datos-demo.mjs; fi
