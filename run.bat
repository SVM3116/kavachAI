@echo off
title Kavach AI Launcher
color 0A

echo.
echo  ==========================================
echo       KAVACH AI - Starting All Services
echo  ==========================================
echo.

:: ── Parse configurations from .env ──
set BACKEND_PORT=8001
if exist "%~dp0.env" (
    for /f "usebackq tokens=1,2 delims==" %%i in ("%~dp0.env") do (
        if "%%i"=="BACKEND_PORT" set BACKEND_PORT=%%j
    )
)

:: ── Start Backend (FastAPI) ──
echo  [1/3] Starting Backend Server (FastAPI on port %BACKEND_PORT%)...
start /min "KavachAI Backend" cmd /k "cd /d "%~dp0backend" && python run.py"

:: ── Start Frontend (Vite on port 5173) ──
echo  [2/3] Starting Frontend Server (Vite)...
start /min "KavachAI Frontend" cmd /k "cd /d "%~dp0kavach-frontend" && npm run dev"

:: ── Wait for servers to start up ──
echo  [3/3] Waiting for servers to start (15 seconds)...
echo.
echo  Please wait...
timeout /t 15 /nobreak > nul

:: ── Open browser automatically ──
echo  Opening Kavach AI in your browser...
start "" "http://localhost:5173"

echo.
echo  ==========================================
echo       Kavach AI is now RUNNING!
echo  ==========================================
echo.
echo   Frontend : http://localhost:5173
echo   Backend  : http://127.0.0.1:%BACKEND_PORT%
echo.
echo  Close the Backend and Frontend windows to stop.
echo.
timeout /t 5 /nobreak > nul
exit

