cd C:\Project\Bechedaw.com-server
call :NODE_PATH
echo Starting TypeScript compilation...
@echo off
call "C:\Program Files\nodejs\node.exe" "C:\Project\Bechedaw.com-server\node_modules\.bin\tsc" --noEmit
echo TypeScript compilation complete. Exit code: %ERRORLEVEL%
exit /b %ERRORLEVEL%