@echo off
title TURKMEN KOMEKCI
if not exist .env copy .env.example .env
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20+ gurulmadyk. https://nodejs.org sahypasyndan guruň.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Kitaphanalar gurulýar...
  call npm install
  if errorlevel 1 pause & exit /b 1
)
echo Sahypa acylýar: http://localhost:3000
call npm start
pause
