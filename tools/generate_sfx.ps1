# MythOfCelda - 8-bit Chiptune Medieval Fantasy SFX Generator
# Synthesizes classic NES-style square, triangle, and noise 16-bit PCM WAV sound effects.

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$AudioDir = Join-Path $Root "assets\audio"
New-Item -ItemType Directory -Force -Path $AudioDir | Out-Null

$SampleRate = 22050

function Write-WavFile {
    param(
        [string]$Path,
        [double[]]$Samples,
        [int]$Rate = 22050
    )
    $numSamples = $Samples.Length
    $dataSize = $numSamples * 2
    $fs = [System.IO.File]::Open($Path, [System.IO.FileMode]::Create)
    $bw = New-Object System.IO.BinaryWriter($fs)
    try {
        # RIFF header
        $bw.Write([System.Text.Encoding]::ASCII.GetBytes("RIFF"))
        $bw.Write([int](36 + $dataSize))
        $bw.Write([System.Text.Encoding]::ASCII.GetBytes("WAVE"))
        # fmt chunk
        $bw.Write([System.Text.Encoding]::ASCII.GetBytes("fmt "))
        $bw.Write([int]16)
        $bw.Write([int16]1)        # PCM
        $bw.Write([int16]1)        # Mono
        $bw.Write([int]$Rate)
        $bw.Write([int]($Rate * 2))
        $bw.Write([int16]2)
        $bw.Write([int16]16)
        # data chunk
        $bw.Write([System.Text.Encoding]::ASCII.GetBytes("data"))
        $bw.Write([int]$dataSize)
        foreach ($s in $Samples) {
            $clamped = [Math]::Max(-1.0, [Math]::Min(1.0, $s))
            $bw.Write([int16]([Math]::Round($clamped * 32767.0)))
        }
    } finally {
        $bw.Close()
        $fs.Close()
    }
}

function New-Wave {
    param(
        [double]$DurationSec,
        [scriptblock]$Generator
    )
    $n = [int]($DurationSec * $SampleRate)
    $buf = New-Object double[] $n
    for ($i = 0; $i -lt $n; $i++) {
        $t = $i / [double]$SampleRate
        $u = $i / [double]$n
        $buf[$i] = & $Generator $t $u $i
    }
    return $buf
}

function Get-Square([double]$phase, [double]$duty = 0.5) {
    $p = $phase - [Math]::Floor($phase)
    if ($p -lt $duty) { return 1.0 } else { return -1.0 }
}

function Get-Triangle([double]$phase) {
    $p = $phase - [Math]::Floor($phase)
    if ($p -lt 0.5) { return 4.0 * $p - 1.0 } else { return 3.0 - 4.0 * $p }
}

$rng = New-Object System.Random(1986)

# 1. Sword Swing (crisp descending noise + metallic square whoosh)
$phase = 0.0
$noiseVal = 0.0
$sword = New-Wave -DurationSec 0.14 -Generator {
    param($t, $u, $i)
    if (($i % 4) -eq 0) { $script:noiseVal = ($rng.NextDouble() * 2.0) - 1.0 }
    $freq = 620.0 - 420.0 * $u
    $script:phase += $freq / $SampleRate
    $env = (1.0 - $u) * (1.0 - $u)
    return (0.45 * $script:noiseVal + 0.35 * (Get-Square $script:phase 0.25)) * $env * 0.65
}
Write-WavFile -Path (Join-Path $AudioDir "sword_swing.wav") -Samples $sword

# 2. Hit Enemy (punchy impact crunch)
$phase = 0.0
$noiseVal = 0.0
$hit = New-Wave -DurationSec 0.16 -Generator {
    param($t, $u, $i)
    if (($i % 6) -eq 0) { $script:noiseVal = ($rng.NextDouble() * 2.0) - 1.0 }
    $freq = 260.0 * [Math]::Pow(0.25, $u)
    $script:phase += $freq / $SampleRate
    $env = [Math]::Pow(1.0 - $u, 1.5)
    return (0.55 * (Get-Square $script:phase 0.5) + 0.45 * $script:noiseVal) * $env * 0.7
}
Write-WavFile -Path (Join-Path $AudioDir "hit_enemy.wav") -Samples $hit

# 3. Player Hurt (classic 8-bit descending buzz)
$phase = 0.0
$hurt = New-Wave -DurationSec 0.28 -Generator {
    param($t, $u, $i)
    $vib = [Math]::Sin($t * 65.0) * 35.0
    $freq = 320.0 - 180.0 * $u + $vib
    $script:phase += $freq / $SampleRate
    $env = (1.0 - $u * 0.85)
    return (Get-Square $script:phase 0.25) * $env * 0.55
}
Write-WavFile -Path (Join-Path $AudioDir "player_hurt.wav") -Samples $hurt

# 4. Pickup Gem (bright two-tone chime B5 -> E6)
$phase = 0.0
$gem = New-Wave -DurationSec 0.22 -Generator {
    param($t, $u, $i)
    $freq = if ($t -lt 0.075) { 987.77 } else { 1318.51 }
    $script:phase += $freq / $SampleRate
    $env = if ($u -gt 0.7) { (1.0 - $u) / 0.3 } else { 1.0 }
    return (Get-Square $script:phase 0.25) * $env * 0.45
}
Write-WavFile -Path (Join-Path $AudioDir "pickup_gem.wav") -Samples $gem

# 5. Pickup Heart (warm rising triad C5 -> E5 -> G5)
$phase = 0.0
$heart = New-Wave -DurationSec 0.27 -Generator {
    param($t, $u, $i)
    $freq = if ($t -lt 0.09) { 523.25 } elseif ($t -lt 0.18) { 659.25 } else { 783.99 }
    $script:phase += $freq / $SampleRate
    $env = if ($u -gt 0.75) { (1.0 - $u) / 0.25 } else { 1.0 }
    return (0.65 * (Get-Triangle $script:phase) + 0.35 * (Get-Square $script:phase 0.5)) * $env * 0.55
}
Write-WavFile -Path (Join-Path $AudioDir "pickup_heart.wav") -Samples $heart

# 6. Chest Open Fanfare (original medieval ascending arpeggio D5-F#5-A5-D6)
$notes = @(
    @{ F = 587.33; D = 0.11 },
    @{ F = 739.99; D = 0.11 },
    @{ F = 880.00; D = 0.11 },
    @{ F = 1174.66; D = 0.36 }
)
$fanfareList = New-Object 'System.Collections.Generic.List[double]'
foreach ($n in $notes) {
    $script:p1 = 0.0
    $script:p2 = 0.0
    $noteFreq = $n.F
    $seg = New-Wave -DurationSec $n.D -Generator {
        param($t, $u, $i)
        $script:p1 += $noteFreq / $SampleRate
        $script:p2 += ($noteFreq * 0.5) / $SampleRate
        $env = if ($u -gt 0.8) { (1.0 - $u) / 0.2 } else { 1.0 }
        return (0.55 * (Get-Square $script:p1 0.25) + 0.45 * (Get-Triangle $script:p2)) * $env * 0.5
    }
    foreach ($val in $seg) { [void]$fanfareList.Add([double]$val) }
}
Write-WavFile -Path (Join-Path $AudioDir "chest_open.wav") -Samples $fanfareList.ToArray()

# 7. Door Unlock (clunk + chime)
$phase = 0.0
$unlock = New-Wave -DurationSec 0.24 -Generator {
    param($t, $u, $i)
    $freq = if ($t -lt 0.08) { 180.0 } elseif ($t -lt 0.14) { 440.0 } else { 660.0 }
    $script:phase += $freq / $SampleRate
    $env = (1.0 - $u * 0.7)
    return (Get-Square $script:phase 0.5) * $env * 0.45
}
Write-WavFile -Path (Join-Path $AudioDir "door_unlock.wav") -Samples $unlock

Write-Output "Successfully generated 7 chiptune WAV SFX files in assets/audio/!"
