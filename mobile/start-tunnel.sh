#!/bin/bash
ulimit -n 65536
cd /Users/mihir/Desktop/udan/mobile
export PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH"
echo "Starting Metro in TUNNEL mode..."
exec npx expo start --port 8082 --tunnel -c
