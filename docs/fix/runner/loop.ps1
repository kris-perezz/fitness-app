# Runs the UI fix plan one fresh headless Claude session at a time.
#   loop.ps1                  run the loop
#   loop.ps1 -Check           print whether the loop would start, and why not
#   loop.ps1 -Once -Prompt x  one run with a custom prompt (testing)
#   loop.ps1 -TestLimit "msg" print how long a usage-limit message would make it sleep
#   loop.ps1 -SelfTest        check marker matching and the usage-limit wait
param([switch]$Check, [switch]$Once, [switch]$SelfTest, [string]$Prompt, [string]$TestLimit)

$ErrorActionPreference = 'Continue'
$runner   = $PSScriptRoot
$fix      = Split-Path $runner -Parent
$repo     = Split-Path (Split-Path $fix -Parent) -Parent
$log      = Join-Path $runner 'log.txt'
$progress = Join-Path $fix 'progress.md'
$stopFile = Join-Path $runner 'STOP'
$running  = Join-Path $runner 'RUNNING'
$approved = Join-Path $runner 'approved.txt'
$branch   = 'fix/ui-backlog'
$phases   = '0', 'L', 'A', 'B', 'C', 'D'
$signOff  = '0', 'A', 'C'
$OutputEncoding = [Text.Encoding]::UTF8
[Console]::OutputEncoding = [Text.Encoding]::UTF8

function Write-Log([string]$m) { Add-Content -Path $log -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $m" -Encoding utf8 }

# Seconds to wait for a usage-limit message, or $null if the text is not one.
function Get-LimitWait([string]$text) {
    if ($text -notmatch '(?i)usage limit|limit reached|hit your .*limit|out of (extra )?usage|limit will reset|rate.?limit|resets? (at )?\d') { return $null }
    $now = Get-Date
    if ($text -match '\|(\d{10})\b') {
        $at = [DateTimeOffset]::FromUnixTimeSeconds([int64]$Matches[1]).LocalDateTime
    } elseif ($text -match '(?i)resets?\s+(?:at\s+)?(?:(?<mon>[A-Z][a-z]{2})\w*\s+(?<day>\d{1,2}),?\s+(?:at\s+)?)?(?<h>\d{1,2})(?::(?<m>\d{2}))?\s*(?<ap>am|pm)') {
        $h = [int]$Matches.h % 12; if ($Matches.ap -ieq 'pm') { $h += 12 }
        $m = if ($Matches.m) { [int]$Matches.m } else { 0 }
        $at = $now.Date.AddHours($h).AddMinutes($m)
        if ($Matches.mon) {
            $month = [datetime]::ParseExact($Matches.mon.Substring(0,1).ToUpper() + $Matches.mon.Substring(1,2).ToLower(), 'MMM', [Globalization.CultureInfo]::InvariantCulture).Month
            $at = (Get-Date -Year $now.Year -Month $month -Day ([int]$Matches.day)).Date.AddHours($h).AddMinutes($m)
            if ($at -lt $now.AddDays(-1)) { $at = $at.AddYears(1) }
        } elseif ($at -le $now) { $at = $at.AddDays(1) }
    } else { return 1800 }
    $wait = [int]($at - $now).TotalSeconds + 120
    if ($wait -lt 60 -or $wait -gt 8 * 86400) { return 1800 }
    return $wait
}

# The date is required so instructions that mention a marker never count as one.
function Get-State([string[]]$lines, [string[]]$ok) {
    $s = @{ Done = $false; Stop = $null; Phase = $null }
    $fails = @{}; $last = @{}
    foreach ($line in $lines) {
        if ($line -cmatch '^FIX PLAN: DONE \d{4}-\d{2}-\d{2}\s*$') { $s.Done = $true }
        if ($line -cmatch '^GATE (0|L|A|B|C|D): (PASS|FAIL|AWAITING KRISTIAN) \d{4}-\d{2}-\d{2}\b') {
            $g = $Matches[1]; $v = $Matches[2]; $last[$g] = $v
            if ($v -eq 'PASS') { $fails[$g] = 0 } elseif ($v -eq 'FAIL') { $fails[$g] = 1 + [int]$fails[$g] }
        }
    }
    foreach ($g in $phases) {
        if ([int]$fails[$g] -ge 2) { $s.Stop = "Gate $g failed twice"; break }
        if ($signOff -contains $g -and $last[$g] -in 'PASS', 'AWAITING KRISTIAN' -and $ok -notcontains $g) {
            $s.Stop = "Gate $g needs Kristian's sign-off"; break
        }
        if ($last[$g] -ne 'PASS') { $s.Phase = $g; break }
    }
    return $s
}

function Read-State {
    $lines = if (Test-Path $progress) { @(Get-Content $progress -Encoding utf8) } else { @() }
    $ok = if (Test-Path $approved) { @(Get-Content $approved | ForEach-Object { $_.Trim() }) } else { @() }
    return Get-State $lines $ok
}

function Get-Dirty { return (@(& git status --porcelain) -join "`n") }

function Get-Blocker {
    if (Test-Path $stopFile) { return 'STOP file found' }
    $now = & git branch --show-current
    if ($now -cne $branch) { return "Wrong branch: $now" }
    if (-not (Test-Path $progress)) { return 'progress.md is missing' }
    $state = Read-State
    if ($state.Done) { return 'The fix plan is done' }
    if ($state.Stop) { return $state.Stop }
    return $null
}

# Public repo: checked here too, so a broken guard.mjs cannot let private files out.
function Push-Branch {
    if ((& git branch --show-current) -cne $branch) { return 'Push skipped: wrong branch.' }
    $remote = & git ls-remote --heads origin "refs/heads/$branch"
    if ($LASTEXITCODE -ne 0) { return 'Push failed: cannot reach GitHub.' }
    $head = & git rev-parse HEAD
    if ($remote -and ($remote -split '\s+')[0] -eq $head) { return $null }
    $touched = @(& git log --name-only --format= 'origin/main..HEAD')
    if ($LASTEXITCODE -ne 0) { return 'Push skipped: cannot list the changed files.' }
    $private = $touched | Where-Object { $_ -match '(^|/)\.claude/|(^|/)SKILL\.md$|(^|/)\.auth/|(^|/)\.env|^docs/strict-review/|^docs/fix/private/|^supabase/' }
    if ($private) { return "Push skipped, these files must not be pushed: $(($private | Select-Object -Unique) -join ', ')" }
    $emailFile = Join-Path $fix 'private\account-email.txt'
    if (-not (Test-Path $emailFile)) { return 'Push skipped: docs/fix/private/account-email.txt is missing.' }
    $emails = @(Get-Content $emailFile | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    if (-not $emails) { return 'Push skipped: the account email file is empty.' }
    foreach ($email in $emails) {
        $hits = @(& git log "-S$email" --format=%h 'origin/main..HEAD')
        if ($LASTEXITCODE -ne 0 -or $hits) { return "Push skipped: the account email is in commits $($hits -join ', ')" }
    }
    $guard = Join-Path $repo 'scripts\fix\guard.mjs'
    if (Test-Path $guard) {
        $out = (& node $guard 2>&1 | ForEach-Object { "$_" }) -join "`n"
        if ($LASTEXITCODE -ne 0) { return "Push skipped, guard.mjs failed:`n$out" }
    }
    $out = (& git push origin $branch 2>&1 | ForEach-Object { "$_" }) -join "`n"
    if ($LASTEXITCODE -ne 0) { return "Push failed:`n$out" }
    Write-Log "Pushed $branch at $($head.Substring(0, 7))."
    return $null
}

if ($Once -and -not $Prompt) { 'blocked: -Once needs -Prompt'; exit 1 }

if ($TestLimit) { "wait=$(Get-LimitWait $TestLimit)"; return }

if ($SelfTest) {
    $script:bad = 0
    function Assert-Equal($name, $got, $want) { if ("$got" -cne "$want") { $script:bad++; "FAIL $name`: got '$got', want '$want'" } else { "ok   $name" } }
    $d = '2026-01-02'
    $prompt = @(Get-Content (Join-Path $runner 'prompt.md') -Encoding utf8)
    $plan = @(Get-Content (Join-Path $repo 'docs\fix-plan.md') -Encoding utf8)
    $s = Get-State ($prompt + $plan) @()
    Assert-Equal 'prompt and plan hold no done marker' $s.Done $false
    Assert-Equal 'prompt and plan hold no gate line' "$($s.Stop)|$($s.Phase)" '|0'
    $s = Get-State @('FIX PLAN: DONE', 'then append FIX PLAN: DONE 2026-01-02', 'FIX PLAN: DONE line goes last', 'GATE 0: PASS once CI is green', "  GATE 0: PASS $d", "- GATE 0: FAIL $d", "gate 0: PASS $d") @()
    Assert-Equal 'mentions of markers are ignored' "$($s.Done)|$($s.Stop)|$($s.Phase)" 'False||0'
    Assert-Equal 'real done marker' (Get-State @("FIX PLAN: DONE $d") @()).Done $true
    Assert-Equal 'gate 0 PASS waits for sign-off' (Get-State @("GATE 0: PASS $d x") @()).Stop "Gate 0 needs Kristian's sign-off"
    Assert-Equal 'gate 0 AWAITING waits for sign-off' (Get-State @("GATE 0: AWAITING KRISTIAN $d x") @()).Stop "Gate 0 needs Kristian's sign-off"
    Assert-Equal 'approved but not yet PASS stays in phase 0' (Get-State @("GATE 0: AWAITING KRISTIAN $d x") @('0')).Phase '0'
    Assert-Equal 'approved gate 0 PASS moves to L' (Get-State @("GATE 0: PASS $d x") @('0')).Phase 'L'
    Assert-Equal 'one FAIL retries' (Get-State @("GATE 0: FAIL $d x") @()).Stop ''
    Assert-Equal 'two FAILs stop' (Get-State @("GATE 0: FAIL $d x", "GATE 0: FAIL $d y") @()).Stop 'Gate 0 failed twice'
    Assert-Equal 'PASS clears FAILs' (Get-State @("GATE 0: PASS $d", "GATE L: FAIL $d", "GATE L: PASS $d", "GATE L: FAIL $d") @('0')).Phase 'L'
    Assert-Equal 'ordinary error is no limit' (Get-LimitWait 'Error: build failed') ''
    Assert-Equal 'limit without a time waits 30 min' (Get-LimitWait 'usage limit reached') 1800
    $at = (Get-Date).AddHours(2)
    $w = Get-LimitWait "You've hit your 5-hour limit - resets $($at.ToString('h:mmtt', [Globalization.CultureInfo]::InvariantCulture).ToLower()) (America/Edmonton)"
    Assert-Equal 'limit with a time waits until then' ($w -gt 7200 -and $w -le 7320 -or $w -gt 7140 -and $w -le 7320) $true
    if ($script:bad) { exit 1 }
    return
}

Set-Location $repo

if ($Check) {
    $b = Get-Blocker
    if ($b) { "blocked: $b" } elseif ((Get-Dirty) -and -not (Test-Path $running)) { 'blocked: uncommitted changes not left by a run' } else { "ready: phase $((Read-State).Phase)" }
    return
}

# Real process variables beat .env files, so runs cannot reach production or spend on OpenAI.
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321'
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY = 'set-from-local-supabase'
$env:SUPABASE_SERVICE_ROLE_KEY = 'set-from-local-supabase'
$env:OPENAI_API_KEY = 'disabled-by-runner'
$env:TEST_EMAIL = 'e2e@example.test'
$env:TEST_PASSWORD = 'local-only-password'
Remove-Item Env:ALLOW_PROD_TEST_USER -ErrorAction SilentlyContinue

# Keep the PC awake while the loop runs (released when the process exits).
Add-Type -Namespace Win -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'
[void][Win.Power]::SetThreadExecutionState([uint32]2147483649)

$claudeArgs = @('-p', '--output-format', 'json', '--model', 'opus', '--strict-mcp-config',
    '--setting-sources', 'project', '--settings', (Join-Path $runner 'settings.json'),
    '--permission-mode', 'dontAsk', '--permission-prompts', 'none')

$stalls = 0; $errors = 0; $run = 0; $pushNote = $null
Write-Log "=== loop start (pid $PID) ==="
while ($true) {
    $blocker = Get-Blocker
    if ($blocker) { Write-Log "Stopping: $blocker."; break }
    $dirty = Get-Dirty
    if ($run -eq 0 -and $dirty -and -not (Test-Path $running)) {
        Write-Log "Stopping: uncommitted changes that no run left behind:`n$dirty"; break
    }

    $run++
    $state = Read-State
    if ($Prompt) { $text = $Prompt } else {
        $names = if (Test-Path $approved) { (Get-Content $approved | Where-Object { $_.Trim() }) -join ', ' } else { '' }
        if (-not $names) { $names = 'none' }
        $text = (Get-Content (Join-Path $runner 'prompt.md') -Raw -Encoding utf8) + "`n`nRunner notes:`n- Phase to work in: $($state.Phase)`n- Approved gates: $names`n"
        if ($dirty) { $text += "- The last run left uncommitted changes. Note them in progress.md, then finish or discard them first:`n$dirty`n" }
        if ($pushNote) { $text += "- The last push did not happen. Fix the cause first:`n$pushNote`n" }
    }
    $before = "$(& git rev-parse HEAD) $((Get-FileHash $progress).Hash)"
    Set-Content -Path $running -Value "pid $PID" -Encoding ascii
    Write-Log "run $run start (phase $($state.Phase))"
    $start = Get-Date
    $out = ($text | & claude @claudeArgs 2>&1 | ForEach-Object { "$_" }) -join "`n"
    $code = $LASTEXITCODE
    $mins = [math]::Round(((Get-Date) - $start).TotalMinutes, 1)

    $result = $null
    $json = ($out -split "`n") | Where-Object { $_ -match '^\s*\{.*"type"\s*:\s*"result"' } | Select-Object -Last 1
    if ($json) { try { $result = $json | ConvertFrom-Json } catch {} }
    $summary = if ($result) { "$($result.result)" } else { $out }
    $isError = ($code -ne 0) -or (-not $result) -or $result.is_error
    Write-Log "run $run end: exit=$code error=$isError ${mins}min cost=$($result.total_cost_usd) turns=$($result.num_turns)`n$summary"
    if (-not (Get-Dirty)) { Remove-Item $running -ErrorAction SilentlyContinue }
    if ($Once) { break }

    if ($isError) {
        $wait = Get-LimitWait $summary
        if ($null -ne $wait) {
            Write-Log "Usage limit detected. Sleeping $([math]::Round($wait/60)) min until $((Get-Date).AddSeconds($wait).ToString('yyyy-MM-dd HH:mm'))."
            Start-Sleep -Seconds $wait; continue
        }
        $errors++
        if ($errors -ge 5) { Write-Log 'Stopping: 5 failed runs in a row.'; break }
        Start-Sleep -Seconds (300 * $errors); continue
    }
    $errors = 0

    $pushNote = Push-Branch
    if ($pushNote) { Write-Log $pushNote }

    $after = "$(& git rev-parse HEAD) $((Get-FileHash $progress).Hash)"
    if ($after -eq $before) {
        $stalls++
        Write-Log "No commit and progress.md unchanged ($stalls/3)."
        if ($stalls -ge 3) { Write-Log 'Stopping: 3 runs in a row made no progress.'; break }
    } else { $stalls = 0 }
}
Write-Log '=== loop end ==='
