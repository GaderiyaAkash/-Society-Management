@echo off
echo ============================================
echo  Samaj Society Management - Frontend
echo ============================================
cd /d "%~dp0frontend"

if not exist "node_modules" (
    echo Installing Node packages (first time only)...
    npm install
)

echo.
echo Starting React frontend on http://localhost:3000
echo Press Ctrl+C to stop.
echo.
npm start
