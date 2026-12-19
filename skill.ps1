$ErrorActionPreference = "Stop"
$BaseUrl = "https://campaste.app"
$CamDir = Join-Path $HOME ".campaste"
$InboxDir = Join-Path $CamDir "inbox"
$AgentSkillDir = Join-Path $HOME ".agents\skills\campaste"
$ClaudeSkillDir = Join-Path $HOME ".claude\skills\campaste"

New-Item -ItemType Directory -Force -Path $InboxDir, $AgentSkillDir, $ClaudeSkillDir | Out-Null

Write-Host "Downloading CamPaste lightweight background daemon & Agent Skill..."
Invoke-RestMethod "$BaseUrl/campaste-cli.mjs" -OutFile (Join-Path $CamDir "campaste-cli.mjs")
Invoke-RestMethod "$BaseUrl/mcp-server.mjs" -OutFile (Join-Path $CamDir "mcp-server.mjs")
Invoke-RestMethod "$BaseUrl/SKILL.md" -OutFile (Join-Path $AgentSkillDir "SKILL.md")
Copy-Item (Join-Path $AgentSkillDir "SKILL.md") (Join-Path $ClaudeSkillDir "SKILL.md") -Force

$NodeBin = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $NodeBin) {
  Write-Host "Node.js (>= 18) is required. Install Node.js first (winget install OpenJS.NodeJS.LTS)." -ForegroundColor Red
  exit 1
}

# Start background daemon hidden and add user Startup shortcut
$CliPath = Join-Path $CamDir "campaste-cli.mjs"
Start-Process -FilePath $NodeBin -ArgumentList "`"$CliPath`" daemon" -WindowStyle Hidden
$StartupVbs = Join-Path ([Environment]::GetFolderPath("Startup")) "CamPasteDaemon.vbs"
Set-Content -Path $StartupVbs -Value "CreateObject(`"Wscript.Shell`").Run `"`"`"$NodeBin`"`" `"`"$CliPath`"`" daemon`", 0, False" -Encoding ASCII

Write-Host "CamPaste Skill & Background Daemon running!" -ForegroundColor Green
& $NodeBin $CliPath qr
