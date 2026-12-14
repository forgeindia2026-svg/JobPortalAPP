@echo off
echo ==============================================
echo Building Admin / HR App APK (AdminRecruitPro)...
echo ==============================================

if "%JAVA_HOME%"=="" (
    if exist "C:\Program Files\Java\jdk-17.0.19" (
        set "JAVA_HOME=C:\Program Files\Java\jdk-17.0.19"
    ) else if exist "C:\Program Files\Java\latest" (
        set "JAVA_HOME=C:\Program Files\Java\latest"
    ) else if exist "C:\Program Files\Android\Android Studio\jbr" (
        set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
    )
)
if "%ANDROID_HOME%"=="" (
    if exist "%LOCALAPPDATA%\Android\Sdk" (
        set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
    ) else if exist "C:\Users\Admin\AppData\Local\Android\Sdk" (
        set "ANDROID_HOME=C:\Users\Admin\AppData\Local\Android\Sdk"
    )
)

set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%"

cd /d "%~dp0admin_mobile\android"
call gradlew assembleRelease
if %ERRORLEVEL% EQU 0 (
    copy /y "%~dp0admin_mobile\android\app\build\outputs\apk\release\app-release.apk" "%~dp0AdminRecruitPro.apk"
    echo.
    echo ==============================================
    echo [SUCCESS] New Admin APK is ready at:
    echo %~dp0AdminRecruitPro.apk
    echo ==============================================
) else (
    echo.
    echo [ERROR] Build failed.
)
pause
