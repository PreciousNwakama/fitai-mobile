$ErrorActionPreference = "Stop"

Set-Location (Resolve-Path "$PSScriptRoot\..")

$env:EXPO_PUBLIC_BYPASS_AUTH = "true"
$env:EXPO_PUBLIC_PREVIEW_ONBOARDING = "false"
$env:EXPO_USE_METRO_WORKSPACE_ROOT = "0"

npx.cmd expo start --dev-client --lan --clear --port 8081
