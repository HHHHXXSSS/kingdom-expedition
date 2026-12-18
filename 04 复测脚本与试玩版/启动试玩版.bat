@echo off
setlocal
cd /d "%~dp0"
title Kingdom Expedition - Demo Server

set "PY="
py -3 --version >nul 2>nul && set "PY=py -3"
if not defined PY python --version >nul 2>nul && set "PY=python"

if defined PY (
  %PY% "%~dp0scripts\launch.py" %*
  if errorlevel 1 pause
) else (
  if exist "%~dp0kingdom-expedition.html" (
    echo Python 3 not found - opening the single-file build in your browser...
    start "" "%~dp0kingdom-expedition.html"
  ) else (
    echo Python 3 not found and kingdom-expedition.html is missing.
    echo Install Python 3, or run: node scripts\standalone.mjs build kingdom-expedition.html
    pause
  )
)
