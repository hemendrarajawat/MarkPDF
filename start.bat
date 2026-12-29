@echo off
setlocal

:: MarkPDF launcher -- installs Node.js if missing, builds once, then opens the app.

cd /d "%~dp0"

:: -- 1. Ensure Node.js is available -------------------------------------------
where node >nul 2>&1
if not errorlevel 1 goto :node_ready

echo Node.js not found -- attempting install via winget...
winget --version >nul 2>&1
if errorlevel 1 (
  echo winget is not available on this system.
  echo Please install Node.js 20+ from https://nodejs.org then re-run this script.
  pause
  exit /b 1
)
winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
if errorlevel 1 (
  echo Node.js installation failed.
  echo Please install Node.js 20+ from https://nodejs.org then re-run this script.
  pause
  exit /b 1
)

:: Refresh PATH so node is visible in this session
set "SYS_PATH="
set "USR_PATH="
for /f "tokens=2*" %%A in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "SYS_PATH=%%B"
for /f "tokens=2*" %%A in ('reg query "HKCU\Environment" /v Path 2^>nul') do set "USR_PATH=%%B"
if defined SYS_PATH set "PATH=%SYS_PATH%;%PATH%"
if defined USR_PATH set "PATH=%USR_PATH%;%PATH%"

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js installed but not found in PATH. Please close and re-run this script.
  pause
  exit /b 1
)

:node_ready
for /f "tokens=*" %%v in ('node -e "process.stdout.write(process.versions.node)"') do set "NODE_VER=%%v"
echo Node.js %NODE_VER% ready.

:: -- 2. Install dependencies (skipped if node_modules is current) -------------
set "LOCK_FILE=package-lock.json"
if not exist "%LOCK_FILE%" set "LOCK_FILE=package.json"

for /f "tokens=*" %%h in ('node -e "const fs=require('fs'),c=require('crypto');process.stdout.write(c.createHash('md5').update(fs.readFileSync(process.argv[1])).digest('hex'))" "%LOCK_FILE%"') do set "LOCK_HASH=%%h"
set "INSTALL_MARKER=node_modules\.install-id"
set "STORED_INSTALL_HASH="
if exist "%INSTALL_MARKER%" set /p STORED_INSTALL_HASH=<"%INSTALL_MARKER%"

set "NEED_INSTALL=0"
if not exist "node_modules\next\" set "NEED_INSTALL=1"
if not exist "node_modules\puppeteer\" set "NEED_INSTALL=1"
if not "%LOCK_HASH%"=="%STORED_INSTALL_HASH%" set "NEED_INSTALL=1"

if "%NEED_INSTALL%"=="1" (
  echo Installing dependencies...
  :: Remove incomplete Puppeteer browser directories so npm ci does not abort
  node -e "const fs=require('fs'),p=require('path'),os=require('os');const dir=p.join(process.env.PUPPETEER_CACHE_DIR||p.join(os.homedir(),'.cache','puppeteer'),'chrome-headless-shell');if(fs.existsSync(dir)){for(const e of fs.readdirSync(dir)){const sub=p.join(dir,e);if(!fs.statSync(sub).isDirectory())continue;const ok=fs.readdirSync(sub).some(c=>fs.existsSync(p.join(sub,c,'chrome-headless-shell.exe'))||fs.existsSync(p.join(sub,c,'chrome-headless-shell')));if(!ok){console.log('Removing incomplete Puppeteer cache:',sub);fs.rmSync(sub,{recursive:true,force:true});}}}"
  call npm ci --prefer-offline --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo Error: Failed to install dependencies.
    pause
    exit /b 1
  )
  :: Complete extraction of any leftover Puppeteer zip archives (Node extract-zip workaround)
  node -e "const fs=require('fs'),p=require('path'),os=require('os'),{execFileSync}=require('child_process');const root=process.env.PUPPETEER_CACHE_DIR||p.join(os.homedir(),'.cache','puppeteer');for(const b of ['chrome','chrome-headless-shell']){const bd=p.join(root,b);if(!fs.existsSync(bd))continue;for(const f of fs.readdirSync(bd)){if(!f.endsWith('.zip'))continue;const bid=f.split('-')[0];const zf=p.join(bd,f);for(const d of fs.readdirSync(bd)){const td=p.join(bd,d);if(d.endsWith('-'+bid)&&fs.statSync(td).isDirectory()){console.log('Completing Puppeteer browser extraction for',bid+'...');fs.rmSync(td,{recursive:true,force:true});fs.mkdirSync(td,{recursive:true});execFileSync('powershell',['-NoProfile','-Command','Expand-Archive -LiteralPath $env:MP_ZIP -DestinationPath $env:MP_DEST -Force'],{env:{...process.env,MP_ZIP:zf,MP_DEST:td},stdio:'inherit'});fs.unlinkSync(zf);}}}}"
  if errorlevel 1 (
    echo.
    echo Error: Failed to extract Puppeteer browser archive.
    pause
    exit /b 1
  )
  > "%INSTALL_MARKER%" echo %LOCK_HASH%
) else (
  echo Dependencies are up to date.
)

:: -- 3. Build (skipped if .next exists and package.json hasn't changed) ------
set "BUILD_MARKER=.next\.build-id"
for /f "tokens=*" %%h in ('node -e "const fs=require('fs'),c=require('crypto');process.stdout.write(c.createHash('md5').update(fs.readFileSync(process.argv[1])).digest('hex'))" "package.json"') do set "PKG_HASH=%%h"
set "STORED_HASH="
if exist "%BUILD_MARKER%" set /p STORED_HASH=<"%BUILD_MARKER%"

set "NEED_BUILD=0"
if not exist ".next\" set "NEED_BUILD=1"
if not exist ".next\BUILD_ID" set "NEED_BUILD=1"
if not "%PKG_HASH%"=="%STORED_HASH%" set "NEED_BUILD=1"

if "%NEED_BUILD%"=="1" (
  echo Building MarkPDF (first run takes ~2 minutes)...
  call npm run build
  if errorlevel 1 (
    echo.
    echo Error: Build failed.
    pause
    exit /b 1
  )
  > "%BUILD_MARKER%" echo %PKG_HASH%
) else (
  echo Using existing build.
)

:: -- 4. Start server in background -------------------------------------------
node -e "const n=require('net'),s=n.connect(3000,'127.0.0.1');s.on('connect',()=>{s.destroy();process.exit(0)});s.on('error',()=>process.exit(1))" >nul 2>&1
if not errorlevel 1 (
  echo.
  echo Error: Port 3000 is already in use. Stop the existing server and try again.
  pause
  exit /b 1
)

echo Starting MarkPDF at http://localhost:3000 ...
start /b cmd /c "npm start"

:: -- 5. Wait for server then open browser ------------------------------------
set "SERVER_READY=0"
for /l %%i in (1,1,30) do (
  timeout /t 1 /nobreak >nul
  node -e "fetch('http://localhost:3000').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >nul 2>&1
  if not errorlevel 1 (
    set "SERVER_READY=1"
    start "" "http://localhost:3000"
    goto :server_up
  )
)

:server_up
if "%SERVER_READY%"=="0" (
  echo.
  echo Warning: Server did not respond within 30s, check output above.
)

echo.
echo MarkPDF is running at http://localhost:3000
echo Close this window to stop the server.
echo.
pause
