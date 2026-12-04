@echo off
rem Double-click to open the Vela app's example family, as on the newest main, in your browser.
rem Needs the setup in infra\windows-setup.md (Git, Node, pnpm). Close this window to stop the demo.
cd /d "%~dp0"
call pnpm demo
pause
