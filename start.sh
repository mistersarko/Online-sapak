#!/usr/bin/env bash
set -e
[ -f .env ] || cp .env.example .env
command -v node >/dev/null || { echo "Node.js 20+ gerek."; exit 1; }
[ -d node_modules ] || npm install
npm start
