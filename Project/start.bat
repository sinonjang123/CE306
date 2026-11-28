@echo off
rem Double-click to start StudentFinance (installs packages on first run)
cd /d "%~dp0server"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Download it from https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing packages for the first time...
  call npm install --no-audit --no-fund
)
start "" http://localhost:3000
call npm start
pause
