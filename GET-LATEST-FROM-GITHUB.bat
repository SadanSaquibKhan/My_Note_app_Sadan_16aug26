@echo off
rem GET-LATEST-FROM-GITHUB.bat  (added at b209)
rem Double-click this to bring THIS folder up to date with GitHub.
rem Use it before starting Claude Code, Grok or Codex in this folder, and after
rem any build that was made somewhere else (for example in the Claude app).
rem It never deletes or overwrites anything: if this folder holds changes that
rem are not on GitHub yet, it stops and says so.
cd /d "%~dp0"
echo.
echo  Margin - checking this folder against GitHub...
echo.
git status --porcelain --untracked-files=no > "%TEMP%\margin_git_status.txt"
for %%A in ("%TEMP%\margin_git_status.txt") do set SIZE=%%~zA
if not "%SIZE%"=="0" (
  echo  STOP: this folder has changes that are NOT on GitHub yet:
  echo.
  type "%TEMP%\margin_git_status.txt"
  echo.
  echo  Nothing was changed. Tell the AI you are working with:
  echo  "the folder has uncommitted changes - see HANDOFF.md Part 2".
  echo.
  pause
  exit /b 1
)
git pull --ff-only origin main
if errorlevel 1 (
  echo.
  echo  STOP: GitHub and this folder have gone different ways. Nothing was changed.
  echo  Tell the AI you are working with - see HANDOFF.md Part 2.
  echo.
  pause
  exit /b 1
)
echo.
echo  This folder now holds:
findstr /C:"var BUILD" index.html
git log --oneline -1
echo.
pause
