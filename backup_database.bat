@echo off
echo ============================================
echo  Samaj Society - Database Backup
echo ============================================

if not exist "backups" mkdir backups

set TIMESTAMP=%DATE:~-4%-%DATE:~3,2%-%DATE:~0,2%_%TIME:~0,2%-%TIME:~3,2%
set TIMESTAMP=%TIMESTAMP: =0%
set BACKUPFILE=backups\samaj_society_%TIMESTAMP%.sql

echo Creating backup: %BACKUPFILE%

"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqldump.exe" -u root -proot samaj_society > "%BACKUPFILE%"

if %ERRORLEVEL% == 0 (
    echo Backup created successfully: %BACKUPFILE%
) else (
    echo ERROR: Backup failed!
)
pause
