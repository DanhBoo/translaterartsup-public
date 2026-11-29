@echo off
rem TranslaterArtSup - khoi dong app dich (http://127.0.0.1:8765)
rem Can Python 3.10 - 3.12 (rapidocr-onnxruntime chua ho tro 3.13+).
setlocal EnableDelayedExpansion
cd /d "%~dp0"

set "VERCHECK=import sys; sys.exit(0 if (3, 10) <= sys.version_info[:2] <= (3, 12) else 1)"

if not exist ".venv\Scripts\python.exe" (
    echo [1/3] Tao moi truong ao .venv ...
    set "PYEXE="
    for %%v in (3.12 3.11 3.10) do (
        if not defined PYEXE (
            py -%%v -c "!VERCHECK!" 1>nul 2>nul && set "PYEXE=py -%%v"
        )
    )
    if not defined PYEXE (
        python -c "!VERCHECK!" 1>nul 2>nul && set "PYEXE=python"
    )
    if not defined PYEXE (
        echo Khong tim thay Python 3.10 - 3.12.
        echo Python 3.13 tro len chua duoc ho tro ^(thu vien OCR rapidocr-onnxruntime yeu cau Python ^< 3.13^).
        echo Hay cai Python 3.12 tu https://www.python.org/downloads/ roi chay lai.
        pause
        exit /b 1
    )
    echo Dung !PYEXE!
    !PYEXE! -m venv .venv
    if not exist ".venv\Scripts\python.exe" (
        echo Khong tao duoc .venv bang !PYEXE!.
        pause
        exit /b 1
    )
)

".venv\Scripts\python.exe" -c "%VERCHECK%" 1>nul 2>nul
if errorlevel 1 (
    echo .venv dang dung Python ngoai khoang 3.10 - 3.12 ^(3.13+ chua ho tro^).
    echo Xoa thu muc .venv roi chay lai run.bat sau khi cai Python 3.12.
    pause
    exit /b 1
)

set "PY=.venv\Scripts\python.exe"

rem Chi cai thu vien khi requirements.txt doi (hash luu trong .venv\.req-hash); lan chay sau khong goi pip.
rem (khong boc "%PY%" trong dau nhay: cmd se nuot dau nhay dau/cuoi cua lenh trong for /f)
set "REQHASH="
set "PORT=8765"
for /f "usebackq tokens=1,2" %%a in (`%PY% scripts\launch_info.py`) do (
    set "REQHASH=%%a"
    set "PORT=%%b"
)
set "OLDHASH="
if exist ".venv\.req-hash" set /p OLDHASH=<".venv\.req-hash"
if not "!REQHASH!"=="!OLDHASH!" (
    echo [2/3] Cai thu vien tu requirements.txt ...
    "%PY%" -m pip install --disable-pip-version-check -r requirements.txt
    if errorlevel 1 (
        echo Cai thu vien that bai. Kiem tra ket noi mang roi chay lai.
        pause
        exit /b 1
    )
    >".venv\.req-hash" echo !REQHASH!
)

if not exist "data\hanviet.json" (
    if exist "data\raw\Unihan.zip" "%PY%" scripts\build_hanviet.py
)
rem Model OCR tieng Han (~13 MB): chi tai khi chua co; loi mang khong chan app (se dung Tesseract kor).
if not exist "data\models\korean_PP-OCRv5_rec_mobile.onnx" "%PY%" scripts\download_models.py

set "TESSDATA_PREFIX=%~dp0data\tessdata"
echo [3/3] Mo http://127.0.0.1:%PORT%  (dong cua so nay de tat app)
start "" /b "%PY%" scripts\open_when_ready.py %PORT%
"%PY%" -m uvicorn app.main:app --host 127.0.0.1 --port %PORT%
endlocal
