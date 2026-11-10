#!/usr/bin/env bash
set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"

echo "🎓 Starting CourseForge (Local-First Learning Platform)..."

# Activate Python virtualenv
if [ ! -d "backend/venv" ]; then
    echo "Creating backend virtual environment..."
    python3 -m venv backend/venv
    source backend/venv/bin/activate
    pip install -r backend/requirements.txt
else
    source backend/venv/bin/activate
fi

# Ensure data directory exists
mkdir -p backend/data/backups

# Start FastAPI backend in background
echo "🚀 Starting Backend on http://localhost:8000..."
uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload &
BACKEND_PID=$!

# Function to kill backend on exit
cleanup() {
    echo "Shutting down CourseForge services..."
    kill $BACKEND_PID 2>/dev/null || true
}
trap cleanup EXIT INT TERM

# Start Vite frontend
echo "✨ Starting Frontend on http://localhost:5173..."
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173

wait $BACKEND_PID
