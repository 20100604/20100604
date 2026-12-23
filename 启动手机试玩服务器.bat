@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo 芽斗士 v3.0 手机试玩服务器
echo 手机与电脑连接同一个 Wi-Fi 后，在手机浏览器打开：
echo     http://电脑局域网IP:8766/
echo 若打不开：请确认 Windows 防火墙允许 TCP 8766 仅本地子网的入站访问。
echo.
set "DSH_NODE=C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
if exist "%DSH_NODE%" (
  "%DSH_NODE%" "mobile-server.mjs"
) else (
  where node >nul 2>nul
  if errorlevel 1 (
    echo Node.js not found. Please install Node.js 18+ or run python -m http.server 8766 --bind 0.0.0.0
    pause
    exit /b 1
  )
  node "mobile-server.mjs"
)
pause
