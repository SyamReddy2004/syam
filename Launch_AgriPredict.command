#!/bin/bash
cd "$(dirname "$0")"
echo "Starting AgriPredict Brain..."
# Kill any existing instance
pkill -f "python3 backend.py" || true

# Start Backend in background
nohup python3 backend.py > backend.log 2>&1 &
BACKEND_PID=$!
echo "Brain ID: $BACKEND_PID"

# Wait for it to start
sleep 3

# Open the App
echo "Opening Dashboard..."
open index.html

echo "AgriPredict is running!"
echo "Close this window to stop the server."
read -p "Press [Enter] to stop..."
kill $BACKEND_PID
