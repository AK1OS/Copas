@echo off
rem Launch Copas without a console window.
rem Uses the local Electron runtime in node_modules, so no global install is needed.
rem "%~dp0." keeps a trailing backslash from escaping the closing quote.
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
