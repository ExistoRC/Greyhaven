@echo off
setlocal
cd /d "%~dp0.."
set "NODE=node"
if exist "runtime\node.exe" set "NODE=runtime\node.exe"
"%NODE%" world\launch.mjs --watch09 --margin-4 --council-A
if errorlevel 1 pause
