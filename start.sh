#!/bin/sh
# Starts the game at http://localhost:8000
cd "$(dirname "$0")" && echo "Open http://localhost:8000 in your browser. Ctrl+C stops it." && python3 -m http.server 8000 --directory game
