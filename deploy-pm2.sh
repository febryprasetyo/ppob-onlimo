#!/bin/bash

# ==============================================================================
# PPOB-ONLIMO Deployment Script
# This script builds the Next.js app and restarts it using PM2.
# ==============================================================================

# Exit on error
set -e

echo "🚀 Starting Deployment Process..."

# 0. Login needs SESSION_SECRET. Generate it once; later deploys keep it.
if [ -z "$SESSION_SECRET" ] && ! grep -qE '^SESSION_SECRET=.+' .env 2>/dev/null; then
    echo "🔑 Generating SESSION_SECRET in .env (everyone has to log in again once)..."
    printf '\nSESSION_SECRET=%s\n' "$(openssl rand -hex 32)" >> .env
fi

# 1. Install dependencies (Optional, uncomment if needed)
# echo "📦 Installing dependencies..."
# npm install

# 2. Build the application
# "next build" overwrites .next while the old server is still using it. Until
# PM2 restarts, changed pages fail in the browser with "Application error: a
# client-side exception has occurred". So never run a bare "npm run build" on
# the server, and put the previous build back if this one fails.
BACKUP_DIR=".next-backup"
rm -rf "$BACKUP_DIR"
if [ -d .next ]; then
    cp -a .next "$BACKUP_DIR"
fi

echo "🏗️ Building the application..."
if ! npm run build; then
    echo "❌ Build failed. Restoring the previous build; the running app is not restarted."
    if [ -d "$BACKUP_DIR" ]; then
        rm -rf .next
        mv "$BACKUP_DIR" .next
    fi
    exit 1
fi
rm -rf "$BACKUP_DIR"

# 3. Handle PM2 Process
APP_NAME="ppob"
POLLER_NAME="ppob-poller"

# "pm2 describe" matches the exact name; grepping "pm2 list" for "ppob" also
# matches "ppob-poller".
if pm2 describe "$APP_NAME" > /dev/null 2>&1; then
    echo "♻️ Restarting existing PM2 process: $APP_NAME..."
    pm2 restart "$APP_NAME"
else
    echo "🆕 Starting new PM2 process: $APP_NAME..."
    pm2 start npm --name "$APP_NAME" -- start
fi

if pm2 describe "$POLLER_NAME" > /dev/null 2>&1; then
    echo "♻️ Restarting existing PM2 process: $POLLER_NAME..."
    pm2 restart "$POLLER_NAME"
else
    echo "🆕 Starting new PM2 process: $POLLER_NAME..."
    pm2 start scripts/pending-poller.js --name "$POLLER_NAME"
fi

echo "✅ Deployment Successful!"
pm2 status

