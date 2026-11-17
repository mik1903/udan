#!/bin/bash
ulimit -n 65536
cd /Users/mihir/Desktop/udan/mobile
export PATH="$HOME/.nvm/versions/node/v20.20.2/bin:$PATH"
IP=$(ipconfig getifaddr en0 || ipconfig getifaddr en1 || ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -n 1)
export REACT_NATIVE_PACKAGER_HOSTNAME="${IP:-127.0.0.1}"
echo "Starting Metro with host IP: $REACT_NATIVE_PACKAGER_HOSTNAME"
exec npx expo start --port 8082 --lan -c
