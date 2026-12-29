@echo off
setlocal

:: MarkPDF launcher -- installs Node.js if missing, builds once, then opens the app.

cd /d "%~dp0"
if not defined PORT set "PORT=3000"

:: -- 1. Ensure Node.js is available -------------------------------------------
where node >nul 2>&1
if not errorlevel 1 goto :node_ready

echo Node.js not found -- attempting install via winget...
winget --version >nul 2>&1
if errorlevel 1 (
  echo winget is not available on this system.
  echo Please install Node.js 22+ from https://nodejs.org then re-run this script.
  pause
  exit /b 1
)
winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
if errorlevel 1 (
  echo Node.js installation failed.
  echo Please install Node.js 22+ from https://nodejs.org then re-run this script.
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
node -e "const [M,m]=process.versions.node.split('.').map(Number);process.exit(M>20||(M===20&&m>=9)?0:1)"
if errorlevel 1 (
  echo Error: Node.js %NODE_VER% is too old. MarkPDF requires Node.js 20.9+ (22+ recommended^).
  echo Please upgrade Node.js from https://nodejs.org then re-run this script.
  pause
  exit /b 1
)
echo Node.js %NODE_VER% ready.

:: -- 2. Install dependencies (skipped if node_modules is current) -------------
set "LOCK_FILE=package-lock.json"
if not exist "%LOCK_FILE%" set "LOCK_FILE=package.json"

for /f "tokens=*" %%h in ('node -e "const fs=require('fs'),c=require('crypto');process.stdout.write(c.createHash('md5').update(fs.readFileSync(process.argv[1])).digest('hex'))" "%LOCK_FILE%"') do set "LOCK_HASH=%%h"
set "INSTALL_MARKER=node_modules\.install-id"
set "STORED_INSTALL_HASH="
if exist "%INSTALL_MARKER%" set /p STORED_INSTALL_HASH=<"%INSTALL_MARKER%"

set "NEED_INSTALL=0"
if not exist "node_modules\next\package.json" set "NEED_INSTALL=1"
if not exist "node_modules\puppeteer\package.json" set "NEED_INSTALL=1"
if not exist "node_modules\next\dist\bin\next" set "NEED_INSTALL=1"
if not "%LOCK_HASH%"=="%STORED_INSTALL_HASH%" set "NEED_INSTALL=1"

if "%NEED_INSTALL%"=="1" (
  echo Installing dependencies...
  :: Remove interrupted staging dirs and incomplete Puppeteer browser directories so install does not abort
  node -e "const fs=require('fs'),p=require('path'),os=require('os');const root=process.env.PUPPETEER_CACHE_DIR||p.join(os.homedir(),'.cache','puppeteer');const hasExe=(d,n)=>{if(!fs.existsSync(d))return false;const q=[d];while(q.length){const cur=q.shift();for(const ent of fs.readdirSync(cur,{withFileTypes:true})){const fp=p.join(cur,ent.name);if(ent.isDirectory())q.push(fp);else if(n.includes(ent.name))return true;}}return false;};for(const [b,names] of [['chrome',['chrome','chrome.exe']],['chrome-headless-shell',['chrome-headless-shell','chrome-headless-shell.exe']]]){const bd=p.join(root,b);if(!fs.existsSync(bd))continue;for(const e of fs.readdirSync(bd)){const sub=p.join(bd,e);if(!fs.statSync(sub).isDirectory())continue;if(e.startsWith('.install-tmp-')||!hasExe(sub,names)){console.log('Removing incomplete Puppeteer cache:',sub);fs.rmSync(sub,{recursive:true,force:true});}}}"
  if not defined PUPPETEER_CHROME_HEADLESS_SHELL_SKIP_DOWNLOAD set "PUPPETEER_CHROME_HEADLESS_SHELL_SKIP_DOWNLOAD=true"
  if exist "package-lock.json" (
    call npm ci --foreground-scripts --prefer-offline --no-audit --no-fund
  ) else (
    call npm install --foreground-scripts --prefer-offline --no-audit --no-fund
  )
  if errorlevel 1 (
    echo.
    echo Error: Failed to install dependencies.
    pause
    exit /b 1
  )
  > "%INSTALL_MARKER%" echo %LOCK_HASH%
) else (
  echo Dependencies are up to date.
)

:: Ensure Puppeteer browser is available if not overridden
if not defined PUPPETEER_EXECUTABLE_PATH if not "%PUPPETEER_SKIP_DOWNLOAD%"=="true" if not "%PUPPETEER_SKIP_DOWNLOAD%"=="1" (
  node -e "(async()=>{const fs=require('fs'),p=require('puppeteer');const ep=await p.executablePath();process.exit(ep&&fs.existsSync(ep)?0:1)})().catch(()=>process.exit(1))" >nul 2>&1
  if errorlevel 1 (
    echo Installing Chromium for PDF export...
    node -e "const fs=require('fs'),p=require('path'),os=require('os');const bd=p.join(process.env.PUPPETEER_CACHE_DIR||p.join(os.homedir(),'.cache','puppeteer'),'chrome');if(fs.existsSync(bd)){for(const e of fs.readdirSync(bd)){const sub=p.join(bd,e);if(!fs.statSync(sub).isDirectory())continue;if(e.startsWith('.install-tmp-')||!fs.readdirSync(sub).some(c=>fs.existsSync(p.join(sub,c,'chrome.exe'))||fs.existsSync(p.join(sub,c,'chrome')))){fs.rmSync(sub,{recursive:true,force:true});}}}"
    call node node_modules\puppeteer\lib\puppeteer\node\cli.js browsers install chrome
    if errorlevel 1 (
      echo.
      echo Error: Failed to install Chromium for Puppeteer.
      pause
      exit /b 1
    )
  )
)

:: -- 3. Build (skipped if .next exists and source/package hasn't changed) ------
set "BUILD_MARKER=.next\.build-id"
for /f "tokens=*" %%h in ('node -e "const fs=require('fs'),c=require('crypto');process.stdout.write(c.createHash('md5').update(fs.readFileSync(process.argv[1])).digest('hex'))" "package.json"') do set "PKG_HASH=%%h"
set "GIT_HEAD="
for /f "tokens=*" %%g in ('git rev-parse HEAD 2^>nul') do set "GIT_HEAD=%%g"
set "BUILD_ID_INPUT=%PKG_HASH%:%GIT_HEAD%"
set "STORED_HASH="
if exist "%BUILD_MARKER%" set /p STORED_HASH=<"%BUILD_MARKER%"

set "NEED_BUILD=0"
if not exist ".next\" set "NEED_BUILD=1"
if not exist ".next\BUILD_ID" set "NEED_BUILD=1"
if not "%BUILD_ID_INPUT%"=="%STORED_HASH%" set "NEED_BUILD=1"

if "%NEED_BUILD%"=="1" (
  echo Building MarkPDF (first run takes ~2 minutes^)...
  if exist ".next\" rmdir /s /q ".next"
  call npm run build
  if errorlevel 1 (
    echo.
    echo Error: Build failed.
    pause
    exit /b 1
  )
  > "%BUILD_MARKER%" echo %BUILD_ID_INPUT%
) else (
  echo Using existing build.
)

:: -- 4 & 5. Start server, wait until healthy, then open browser ----------------
node -e "const n=require('net'),p=Number(process.argv[1]);const c=h=>new Promise(r=>{const s=n.connect({port:p,host:h});s.once('connect',()=>{s.destroy();r(true)});s.once('error',()=>r(false))});Promise.all([c('127.0.0.1'),c('::1')]).then(r=>process.exit(r.some(Boolean)?0:1))" "%PORT%" >nul 2>&1
if not errorlevel 1 (
  echo.
  echo Error: Port %PORT% is already in use. Stop the existing server or set PORT=^<port^> and try again.
  pause
  exit /b 1
)

echo Starting MarkPDF at http://localhost:%PORT% ...
node -e "const {spawn}=require('child_process');const port=process.argv[1];const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-p',port],{stdio:'inherit',env:{...process.env,NODE_ENV:'production',PORT:port}});let exiting=false;const stop=()=>{exiting=true;try{child.kill()}catch{}};process.on('SIGINT',stop);process.on('SIGTERM',stop);child.on('exit',(code,sig)=>{if(exiting)process.exit(0);console.error('\nError: MarkPDF server exited unexpectedly.');process.exit(code||1)});(async()=>{const health='http://127.0.0.1:'+port+'/api/health';const url='http://localhost:'+port;for(let i=0;i<60;i++){if(exiting||child.exitCode!==null)return;try{const r=await fetch(health);if(r.ok){spawn('cmd',['/c','start','',url],{stdio:'ignore',detached:true}).unref();console.log('\nMarkPDF is running at '+url+'\nPress Ctrl+C or close this window to stop.');return}}catch{}await new Promise(r=>setTimeout(r,500))}console.error('\nWarning: Server did not respond within 30s, check output above.')})()" "%PORT%"
if errorlevel 1 (
  echo.
  pause
  exit /b 1
)
