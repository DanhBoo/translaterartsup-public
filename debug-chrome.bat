@echo off
rem Mo Chrome rieng (profile .chrome-debug-profile, cong 9333) + nap extension. Dung: debug-chrome.bat [URL]
cd /d "%~dp0"
node tools\debug-chrome.mjs %1
