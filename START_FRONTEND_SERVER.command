#!/bin/bash
cd "$(dirname "$0")"

# Kill any existing server on 8000
lsof -ti:8000 | xargs kill -9 2>/dev/null

echo "------------------------------------------------"
echo "AgriPredict WEB SERVER STARTED"
echo "------------------------------------------------"
echo "Access the platform at:"
echo "Local: http://localhost:8000"
echo "Network: http://192.168.10.38:8000"
echo "------------------------------------------------"
echo "Press CTRL+C to stop the server"

python3 -m http.server 8000
