@echo off
cd /d "%~dp0"
set HOST=127.0.0.1
set PORT=3061
node -e "fetch('http://127.0.0.1:3061/',{signal:AbortSignal.timeout(1500)}).then(r=>r.text()).then(t=>process.exit(t.includes('Mini Kollan Somiti HQ')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
 start "" "http://127.0.0.1:3061/"
 exit /b
)
if not exist node_modules\ws\package.json call npm ci
if not exist node_modules\ws\package.json exit /b 1
echo Mini Kollan Somiti HQ - open http://127.0.0.1:3061/ and keep this window open while playing.
node server.js
pause

