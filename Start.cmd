@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 20 or newer with npm, then open Start.cmd again.
  goto finish
)
if not exist "node_modules" (
  echo Installing Web Demo dependencies from npm for the first run...
  call npm ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 goto finish
)
node scripts\studio.cjs
if not errorlevel 1 (
  popd
  exit /b 0
)
:finish
popd
pause
