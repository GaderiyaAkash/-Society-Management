@echo off
echo ============================================
echo  Samaj Society - Database Setup
echo ============================================
echo.
echo Step 1: Create the database manually in MySQL
echo   mysql -u root -p -e "CREATE DATABASE samaj_society CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
echo.
echo Step 2: Edit backend\.env and set your MYSQL_PASSWORD
echo.
echo Step 3: Running Python database initialisation...
echo.

cd /d "%~dp0backend"

if not exist "venv\Scripts\activate.bat" (
    echo Creating virtual environment...
    python -m venv venv
)

call venv\Scripts\activate.bat
pip install -r requirements.txt --quiet

python init_db.py

if %ERRORLEVEL% == 0 (
    echo.
    echo Database setup complete!
    echo Default login: admin / admin123
    echo IMPORTANT: Change password after first login!
) else (
    echo.
    echo ERROR: Setup failed. Check MYSQL_PASSWORD in backend\.env
)
pause
