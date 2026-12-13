# MythOfCelda - Extra 16x16 Medieval Fantasy Sprites (Villages, Ruins, NPCs, Boss)
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$SpritesDir = Join-Path $Root "assets\sprites"
New-Item -ItemType Directory -Force -Path $SpritesDir | Out-Null

$PaletteHex = New-Object 'System.Collections.Generic.Dictionary[string,string]'
$PaletteHex['.'] = $null
$PaletteHex['K'] = '#141013'
$PaletteHex['W'] = '#F4F1DE'
$PaletteHex['Y'] = '#F2CC38'
$PaletteHex['O'] = '#D9822B'
$PaletteHex['R'] = '#C93838'
$PaletteHex['r'] = '#7A1C1C'
$PaletteHex['P'] = '#F2C6A0'
$PaletteHex['p'] = '#C98A63'
$PaletteHex['G'] = '#4E9A47'
$PaletteHex['g'] = '#2D6A35'
$PaletteHex['l'] = '#7BC950'
$PaletteHex['T'] = '#2B7A5B'
$PaletteHex['t'] = '#184D3A'
$PaletteHex['B'] = '#8C5A32'
$PaletteHex['b'] = '#59361C'
$PaletteHex['d'] = '#C49A6C'
$PaletteHex['e'] = '#9E7549'
$PaletteHex['S'] = '#8D99AE'
$PaletteHex['s'] = '#5C677D'
$PaletteHex['c'] = '#333A4A'
$PaletteHex['C'] = '#B8C4D4'
$PaletteHex['U'] = '#2E7CC9'
$PaletteHex['u'] = '#1D4E89'
$PaletteHex['a'] = '#70C1E8'
$PaletteHex['V'] = '#7B4B94'
$PaletteHex['v'] = '#4B2863'
$PaletteHex['F'] = '#FF6B35'
$PaletteHex['f'] = '#FFD166'

$Palette = New-Object 'System.Collections.Generic.Dictionary[string,System.Drawing.Color]'
foreach ($k in $PaletteHex.Keys) {
    if ($null -eq $PaletteHex[$k]) { $Palette[$k] = [System.Drawing.Color]::FromArgb(0,0,0,0) }
    else { $Palette[$k] = [System.Drawing.ColorTranslator]::FromHtml($PaletteHex[$k]) }
}

$Extra = [ordered]@{}

# 0: Village House Roof (Red medieval shingles)
$Extra["house_roof"] = @(
    "GGGGKKKKKKKKGGGG",
    "GGKKRRRRRRRRKKGG",
    "GKRRrRRRRRRrRRKG",
    "KRRRRRRRRRRRRRRK",
    "KrrKrrKrrKrrKrrK",
    "KRRRRRRRRRRRRRRK",
    "KRRrRRrRRrRRrRRK",
    "KrrKrrKrrKrrKrrK",
    "KRRRRRRRRRRRRRRK",
    "KRRrRRrRRrRRrRRK",
    "KrrKrrKrrKrrKrrK",
    "KRRRRRRRRRRRRRRK",
    "KrrrrrrrrrrrrrrK",
    "KBBBBBBBBBBBBBBK",
    "KbbbbbbbbbbbbbbK",
    "KKKKKKKKKKKKKKKK"
)

# 1: Village House Wall (Half-timbered cottage with window & door)
$Extra["house_wall"] = @(
    "KBBBBBBBBBBBBBBK",
    "KBWWWWKBBKWWWWBK",
    "KBWaaWKBBKWaaWBK",
    "KBWaaWKBBKWaaWBK",
    "KBKKKKKBBKKKKKBK",
    "KBBBBBBBBBBBBBBK",
    "KBWWWKBBBBKWWWBK",
    "KBWWWKBBBBKWWWBK",
    "KBWWWKBbbBKWWWBK",
    "KBWWWKBBYBKWWWBK",
    "KBWWWKBbbBKWWWBK",
    "KBWWWKBBBBKWWWBK",
    "KSSSSKBBBBKSSSSK",
    "KssssKBBBBKssssK",
    "KccccccccccccccK",
    "KKKKKKKKKKKKKKKK"
)

# 2: Ancient Ruin Pillar (Mossy broken column)
$Extra["ruin_pillar"] = @(
    "GGGGKKKKKKKKGGGG",
    "GGGKCllSSSCCKGGG",
    "GGKCSlSSSSSSCKGG",
    "GGKCSgSSSSSSCKGG",
    "GGKccSSSSSSccKGG",
    "GGGKKSSSSSSKKGGG",
    "GGGGKSCssSSKGGGG",
    "GGGGKSCssSgKGGGG",
    "GGGGKSCssSlKGGGG",
    "GGGGKSCssSgKGGGG",
    "GGGGKSCssSSKGGGG",
    "GGGKKSSSSSSKKGGG",
    "GGKCCSSSSSSCCKGG",
    "GGKSSSSSSSSSSKGG",
    "GGKccccccccccKGG",
    "GGKKKKKKKKKKKKGG"
)

# 3: Ruin Floor (Mossy ancient stone)
$Extra["ruin_floor"] = @(
    "cSSSSSSscSSSSSSc",
    "cSssgSSscSsssssc",
    "cSsgGSSscSsKsssc",
    "cSsssssscSssKssc",
    "cssssssscssssssc",
    "cccccccccccccccc",
    "cSSSscSSSSSSscSc",
    "csssscSssgSsscsc",
    "csssscSsgGSsscsc",
    "csssscSsssssscsc",
    "csssscssssssscsc",
    "cccccccccccccccc",
    "cSSSSSSscSSSSSSc",
    "cSsKsssscSsssssc",
    "cSssKssscSssgSsc",
    "cccccccccccccccc"
)

# 4: Village Fountain (Healing spring)
$Extra["fountain"] = @(
    "....KKKKKKKK....",
    "..KKSSSSSSSSKK..",
    ".KSSaaaaaaaaSSK.",
    "KSSaaUUaaUUaaSSK",
    "KSaUUUaaaaUUUaSK",
    "KSaUUaaWWaaUUaSK",
    "KSaUUaWWWWaUUaSK",
    "KSaUUaaWWaaUUaSK",
    "KSaUUUaaaaUUUaSK",
    "KSSaaUUUUUUaaSSK",
    ".KSSaaaaaaaaSSK.",
    ".KssSSSSSSSSssK.",
    "..KKssssssssKK..",
    "...KccccccccK...",
    "....KKKKKKKK....",
    "................"
)

# 5: NPC Elder (Wise Quest Giver with white beard & blue robe)
$Extra["npc_elder"] = @(
    ".....KKKKKK.....",
    "....KUUUUUUK....",
    "...KUUaUUaUUK...",
    "...KWWWWWWWWK...",
    "...KPKPPPPKPK...",
    "....KPPPPPPK....",
    "...KWWWWWWWWK...",
    "...KWWWWWWWWK...",
    "..KUUWWWWWWUUK..",
    "..KUUUWWWWUUUK..",
    "..KPKUUUUUUKPK..",
    "...KKuUUUUuKK...",
    "....KuUUUUuK....",
    "....KuUUUUuK....",
    "....KbbKKbbK....",
    "....KKKKKKKK...."
)

# 6: NPC Merchant (Purple hood, gold trim, backpack)
$Extra["npc_merchant"] = @(
    ".....KKKKKK.....",
    "....KVVVVVVK....",
    "...KVYYYYYYVK...",
    "...KVVPPPPVVk...",
    "...KPKPPPPKPK...",
    "....KPPPPPPK....",
    "...KKVVVVVVKK...",
    "..KVVKYVVYKBBK..",
    "..KVVKYYYYKBYK..",
    "..KPKKVVVVKBBK..",
    "...KKvVVVVvKK...",
    "....KvVVVVvK....",
    "....KbbKKbbK....",
    "....KbbKKbbK....",
    "....KKKKKKKK....",
    "................"
)
$Extra["npc_merchant"][3] = "...KVVPPPPVVk...".Replace("k","K")

# 7: NPC Blacksmith / Villager (Red tunic, brown apron)
$Extra["npc_smith"] = @(
    ".....KKKKKK.....",
    "....KbbbbbbK....",
    "...KbbBBBBbbK...",
    "...KBPPPPPPBK...",
    "...KPKPPPPKPK...",
    "....KPPPPPPK....",
    "...KKRRRRRRKK...",
    "..KRRKBBBBKRRK..",
    "..KRRKBBBBKRRK..",
    "..KPKKBBBBKKPK..",
    "...KKbBBBBbKK...",
    "....KbBBBBbK....",
    "....KbbKKbbK....",
    "....KbbKKbbK....",
    "....KKKKKKKK....",
    "................"
)

# 8: Boss - Dread Lich / Crimson Overlord Frame 1
$Extra["boss_1"] = @(
    "..KK..KKKK..KK..",
    ".KYYKKYYYYKKYYK.",
    "..KYYKvvvvKYYK..",
    "...KKvvvvvvKK...",
    "..KvvKRRRRKvvK..",
    "..KvKRYKKYRKvK..",
    "..KvvKRRRRKvvK..",
    ".KKvvvvvvvvvvKK.",
    "KRRKvvYYYYvvKRRK",
    "KRRKvvvYYvvvKRRK",
    "KFFKvvvvvvvvKFFK",
    ".KKKvvRRRRvvKKK.",
    "..KvvvRRRRvvvK..",
    "..KvvKvvvvKvvK..",
    "..KvvK.KK.KvvK..",
    "..KKKK....KKKK.."
)

# 9: Boss - Dread Lich / Crimson Overlord Frame 2 (arms raised casting)
$Extra["boss_2"] = @(
    "KK....KKKK....KK",
    "KFFK.KYYYYK.KFFK",
    ".KYYKKvvvvKKYYK.",
    "..KKvvvvvvvvKK..",
    "..KvvKRRRRKvvK..",
    "..KvKRYKKYRKvK..",
    "..KvvKRRRRKvvK..",
    "..KvvvvvvvvvvK..",
    "..KKvvYYYYvvKK..",
    "...KvvvYYvvvK...",
    "...KvvvvvvvvK...",
    "..KKvvRRRRvvKK..",
    "..KvvvRRRRvvvK..",
    "..KvvKvvvvKvvK..",
    "...KKK.KK.KKK...",
    "................"
)

# 10: Ruby Red (20 value)
$Extra["ruby_red"] = @(
    "................",
    ".......KK.......",
    "......KRRK......",
    ".....KRWWRK.....",
    "....KRWRRRRK....",
    "...KRRRRRRRRK...",
    "...KRRRRRRRRK...",
    "...KRRRRRRRrk...",
    "...KRRRRRRrrK...",
    "...KRRRRRrrrK...",
    "....KRRRrrrK....",
    ".....KRrrrK.....",
    "......KrrK......",
    ".......KK.......",
    "................",
    "................"
)
$Extra["ruby_red"][7] = "...KRRRRRRRrk...".Replace("k","K")

# 11: Ruby Blue (5 value)
$Extra["ruby_blue"] = @(
    "................",
    ".......KK.......",
    "......KaaK......",
    ".....KaWWaK.....",
    "....KaWUUUaK....",
    "...KaUUUUUUUK...",
    "...KUUUUUUUUK...",
    "...KUUUUUUUuK...",
    "...KUUUUUUuuK...",
    "...KUUUUUuuuK...",
    "....KUUUuuuK....",
    ".....KUuuuK.....",
    "......KuuK......",
    ".......KK.......",
    "................",
    "................"
)

$cols = 4
$rows = [int][Math]::Ceiling($Extra.Count / $cols)
$bmp = New-Object System.Drawing.Bitmap(($cols * 16), ($rows * 16), [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::Transparent)
$g.Dispose()

$idx = 0
foreach ($name in $Extra.Keys) {
    $ox = ($idx % $cols) * 16
    $oy = ([int][Math]::Floor($idx / $cols)) * 16
    $grid = $Extra[$name]
    for ($y = 0; $y -lt 16; $y++) {
        $row = $grid[$y]
        if ($row.Length -ne 16) { throw "$name row $y len $($row.Length)" }
        for ($x = 0; $x -lt 16; $x++) {
            $ch = [string]$row[$x]
            $bmp.SetPixel($ox + $x, $oy + $y, $Palette[$ch])
        }
    }
    $idx++
}

$outPath = Join-Path $SpritesDir "world_extra.png"
$bmp.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
Write-Output "Generated $outPath ($($Extra.Count) sprites)"
