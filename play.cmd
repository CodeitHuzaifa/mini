@echo off
cd /d "%~dp0"
if not exist node_modules\ws\package.json call npm ci
if not exist node_modules\ws\package.json exit /b 1
set HOST=127.0.0.1
set PORT=3057
echo Open http://127.0.0.1:3057/ in your browser once the server is listening.
node server.js
pause
