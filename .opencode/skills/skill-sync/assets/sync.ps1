#!/usr/bin/env pwsh
# Sync skill metadata to AGENTS.md Auto-invoke sections
# Usage: .\sync.ps1 [-DryRun] [-Scope <scope>]

param(
    [switch]$DryRun,
    [string]$Scope = ""
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent (Split-Path -Parent $ScriptDir)
$Colors = @{
    Red    = "`e[0;31m"
    Green  = "`e[0;32m"
    Yellow = "`e[1;33m"
    Blue   = "`e[0;34m"
    NC     = "`e[0m"
}

# Scope to AGENTS.md mapping
function Get-AgentsPath {
    param([string]$ScopeName)
    switch ($ScopeName) {
        "root"     { return "$RepoRoot\AGENTS.MD" }
        "backend"  { return "$RepoRoot\backend\AGENTS.md" }
        "frontend" { return "$RepoRoot\frontend\AGENTS.md" }
        default    { return "" }
    }
}

# Extract YAML frontmatter field
function Extract-Field {
    param([string]$File, [string]$Field)
    $inFrontmatter = $false
    $inMetadata = $false
    $value = ""

    Get-Content $File | ForEach-Object {
        if ($_ -match "^---\$") {
            $inFrontmatter = -not $inFrontmatter
            if (-not $inFrontmatter) { return }
            next
        }

        if ($inFrontmatter -and $_ -match "^metadata:") {
            $inMetadata = $true
            next
        }

        if ($inFrontmatter -and $inMetadata -and $_ -match "^[a-z]") {
            if ($_ -notmatch "^\s") { $inMetadata = $false }
        }

        if ($inFrontmatter -and $inMetadata -and $_ -match "^$Field`:") {
            $_ -match "^[^:]+:\s*(.*)$" | Out-Null
            $value = $matches[1].Trim()
            if ($value -match "^['""]|['""]$") {
                $value = $value.Trim("'","`"")
            }
            return
        }
    }
    return $value
}

# Extract metadata.auto_invoke (handles single and list)
function Extract-Metadata {
    param([string]$File, [string]$Field)
    $inFrontmatter = $false
    $inMetadata = $false
    $values = @()

    Get-Content $File | ForEach-Object {
        if ($_ -match "^---\$") {
            $inFrontmatter = -not $inFrontmatter
            if (-not $inFrontmatter) { return }
            next
        }

        if ($inFrontmatter -and $_ -match "^metadata:") {
            $inMetadata = $true
            next
        }

        if ($inFrontmatter -and $inMetadata -and $_ -match "^[a-z]") {
            if ($_ -notmatch "^\s") { $inMetadata = $false }
        }

        if ($inFrontmatter -and $inMetadata -and $_ -match "^$Field`:?\s*(.*)$") {
            $rest = $matches[1].Trim()

            if ($rest) {
                # Single line: auto_invoke: "Action"
                $rest = $rest.Trim("'",""" )
                $values += $rest
            } else {
                # Multi-line list
                $lineNum = $_.ReadCount + 1
                while ($lineNum -lt (Get-Content $File).Count) {
                    $line = (Get-Content $File)[$lineNum]
                    $lineNum++

                    if ($line -match "^---\$") { break }
                    if ($line -notmatch "^\s+-\s+") {
                        if ($line -match "^[a-z]") { break }
                        if ($line -match "^\s*$") { continue }
                    }

                    $line -match "^\s+-\s+(.*)$" | Out-Null
                    $item = $matches[1].Trim().Trim("'",""" )
                    if ($item) { $values += $item }
                }
            }
            return
        }
    }
    return ($values -join "|")
}

Write-Host "$($Colors.Blue)Skill Sync - Updating AGENTS.md Auto-invoke sections$($Colors.NC)"
Write-Host "========================================================"
Write-Host ""

# Find all SKILL.md files in skill directories
$SkillDirs = @(
    "$RepoRoot\skills"
)

$SkillsByScope = @{}

foreach ($dir in $SkillDirs) {
    if (-not (Test-Path $dir)) { continue }

    Get-ChildItem -Path $dir -Directory | ForEach-Object {
        $skillDir = $_.Name
        $skillFile = Join-Path $dir (Join-Path $skillDir "SKILL.md")

        if (-not (Test-Path $skillFile)) { return }

        $name = Extract-Field -File $skillFile -Field "name"
        $scopeRaw = Extract-Metadata -File $skillFile -Field "scope"
        $autoInvokeRaw = Extract-Metadata -File $skillFile -Field "auto_invoke"

        if (-not $name) { $name = $skillDir }

        # Parse scopes (comma or space separated)
        $scopes = $scopeRaw -split "[,\s]+" | Where-Object { $_ }
        $autoInvokes = $autoInvokeRaw -split "\|" | Where-Object { $_ }

        foreach ($scope in $scopes) {
            $scope = $scope.Trim()
            if (-not $scope) { continue }
            if ($Scope -and $scope -ne $Scope) { continue }

            if (-not $SkillsByScope.ContainsKey($scope)) {
                $SkillsByScope[$scope] = @()
            }

            foreach ($action in $autoInvokes) {
                $action = $action.Trim()
                if ($action) {
                    $SkillsByScope[$scope] += @{ Action = $action; Skill = $name }
                }
            }
        }
    }
}

# Generate and write sections
foreach ($scope in $SkillsByScope.Keys | Sort-Object) {
    $agentsPath = Get-AgentsPath -ScopeName $scope

    if (-not $agentsPath -or -not (Test-Path $agentsPath)) {
        Write-Host "$($Colors.Yellow)Warning: No AGENTS.md found for scope '$scope'$($Colors.NC)"
        continue
    }

    Write-Host "$($Colors.Blue)Processing: $scope -> $(Split-Path (Split-Path $agentsPath -Parent) -Leaf)/AGENTS.md$($Colors.NC)"

    # Build table
    $table = @"
### Auto-invoke Skills

When performing these actions, ALWAYS invoke the corresponding skill FIRST:

| Action | Skill |
|--------|-------|

"@

    $SkillsByScope[$scope] | Sort-Object { $_.Action } | ForEach-Object {
        $table += "| $($_.Action) | ``$($_.Skill)`` |`n"
    }

    if ($DryRun) {
        Write-Host "$($Colors.Yellow)[DRY RUN] Would update $agentsPath with:|$($Colors.NC)"
        Write-Host $table
        Write-Host ""
    } else {
        # Check if section exists
        $content = Get-Content $agentsPath -Raw

        if ($content -match "(?s)### Auto-invoke Skills.*?(?=^## |\Z)") {
            # Replace existing section
            $content = $content -replace "(?s)### Auto-invoke Skills.*?(?=^## |\Z)", $table.TrimEnd()
        } else {
            # Insert after Available Skills table
            $content = $content -replace "(?>\| Skill.*?\|.*?\|`n)(?=\n## )", "`$0$table"
        }

        Set-Content -Path $agentsPath -Value $content -NoNewline
        Write-Host "$($Colors.Green)  ✓ Updated Auto-invoke section$($Colors.NC)"
    }
}

Write-Host ""
Write-Host "$($Colors.Green)Done!$($Colors.NC)"
