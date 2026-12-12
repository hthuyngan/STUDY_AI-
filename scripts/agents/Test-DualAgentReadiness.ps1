[CmdletBinding()]
param([string]$RepoPath = (Get-Location).Path)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$configPath = Join-Path $PSScriptRoot 'agent-config.json'
$config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
$branch = (& git -C $RepoPath branch --show-current 2>$null | Out-String).Trim()
$head = (& git -C $RepoPath rev-parse HEAD 2>$null | Out-String).Trim()
$valid = $config.workflowModel -eq 'codex-fullstack-single-writer' -and
    $config.owner.name -eq 'Codex Local' -and
    $config.owner.singleWriterOnly -eq $true -and
    @($config.nonParticipants) -contains 'Antigravity'
[ordered]@{
    project = $config.project
    workflow_model = $config.workflowModel
    status = if ($valid) { 'READY' } else { 'BLOCKED' }
    owner = $config.owner.name
    owner_roles = @($config.owner.roles)
    nonparticipants = @($config.nonParticipants)
    repo_branch = $branch
    repo_head_sha = $head
    worktree_dirty = [bool](& git -C $RepoPath status --porcelain)
    note = 'Readiness validates repository ownership rules only; it does not inspect credentials or imply tests have passed.'
} | ConvertTo-Json -Depth 6
if (-not $valid) { exit 1 }
