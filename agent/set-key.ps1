# Saves an API key OUTSIDE the Drive-synced folder (%LOCALAPPDATA%\MedusaManager\secrets.json).
# The key is typed hidden and never printed. Usage:
#   powershell -File agent\set-key.ps1                       (Gemini, the default)
#   powershell -File agent\set-key.ps1 -Name ANTHROPIC_API_KEY
param([ValidateSet('GEMINI_API_KEY', 'ANTHROPIC_API_KEY')][string]$Name = 'GEMINI_API_KEY')

$dir  = Join-Path $env:LOCALAPPDATA 'MedusaManager'
$file = Join-Path $dir 'secrets.json'
New-Item -ItemType Directory -Force $dir | Out-Null

$secure = Read-Host "Paste your $Name (input is hidden)" -AsSecureString
$bstr   = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
$key    = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
if (-not $key -or -not $key.Trim()) { Write-Host 'Nothing entered, nothing saved.'; exit 1 }
if ($key.Trim() -notmatch '^[\x21-\x7e]{8,500}$') { Write-Host 'That does not look like a key (spaces, line breaks or odd characters). Nothing saved.'; exit 1 }

$data = @{}
if (Test-Path $file) {
  (Get-Content $file -Raw | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $data[$_.Name] = $_.Value }
}
$data[$Name] = $key.Trim()
$json = $data | ConvertTo-Json
[IO.File]::WriteAllText($file, $json, (New-Object Text.UTF8Encoding $false))
Write-Host "Saved $Name to $file"
