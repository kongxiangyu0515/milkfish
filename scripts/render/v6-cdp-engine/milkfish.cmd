@echo off
setlocal
pushd "%~dp0..\..\.." || exit /b 1
node --import tsx scripts/render/v6-cdp-engine/render-pipeline.ts %*
set "rc=%errorlevel%"
popd
exit /b %rc%
