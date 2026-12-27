@echo off
echo ============================================
echo  Samaj Society Management - Backend Server
echo ============================================
cd /d "%~dp0backend"

if not exist "venv\Scripts\activate.bat" (
    echo Creating virtual environment...
    python -m venv venv
)

call venv\Scripts\activate.bat
echo Installing dependencies...
pip install -r requirements.txt --quiet

echo.
echo Starting Flask backend on http://localhost:5000
echo Press Ctrl+C to stop.
echo.
python app.py
pause
