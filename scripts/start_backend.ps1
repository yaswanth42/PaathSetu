# Start PaathaSetu FastAPI Backend
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not (Test-Path "backend\.venv\Scripts\python.exe")) {
  Write-Error "Virtual environment not found. Create it and install backend\requirements.txt first."
}
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload --reload-dir backend/app
