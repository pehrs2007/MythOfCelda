# MythOfCelda - 16x16 Medieval Fantasy Pixel Art Asset Generator
# Generates cohesive NES/16-bit-inspired 16x16 tilesets, sprites, items/UI, and a 4x preview sheet.

Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$AssetsDir = Join-Path $Root "assets"
$TilesetsDir = Join-Path $AssetsDir "tilesets"
$SpritesDir = Join-Path $AssetsDir "sprites"
$IndividualDir = Join-Path $AssetsDir "individual"

New-Item -ItemType Directory -Force -Path $TilesetsDir, $SpritesDir, `
    (Join-Path $IndividualDir "overworld"), `
    (Join-Path $IndividualDir "dungeon"), `
    (Join-Path $IndividualDir "hero"), `
    (Join-Path $IndividualDir "enemies"), `
    (Join-Path $IndividualDir "items") | Out-Null

# Cohesive Medieval Fantasy 16-bit / NES-inspired Palette (case-sensitive dictionary)
$PaletteHex = New-Object 'System.Collections.Generic.Dictionary[string,string]'
$PaletteHex['.'] = $null        # Transparent
$PaletteHex['K'] = '#141013'    # Deep Ink Outline
$PaletteHex['W'] = '#F4F1DE'    # Parchment White
$PaletteHex['Y'] = '#F2CC38'    # Bright Gold
$PaletteHex['O'] = '#D9822B'    # Warm Amber / Gold Shade
$PaletteHex['R'] = '#C93838'    # Crimson Red
$PaletteHex['r'] = '#7A1C1C'    # Dark Crimson
$PaletteHex['P'] = '#F2C6A0'    # Fair Skin
$PaletteHex['p'] = '#C98A63'    # Skin Shade
$PaletteHex['G'] = '#4E9A47'    # Lush Grass Green
$PaletteHex['g'] = '#2D6A35'    # Forest Shadow Green
$PaletteHex['l'] = '#7BC950'    # Bright Leaf / Highlight Green
$PaletteHex['T'] = '#2B7A5B'    # Hero Tunic Emerald-Teal
$PaletteHex['t'] = '#184D3A'    # Tunic Dark Shadow
$PaletteHex['B'] = '#8C5A32'    # Warm Wood / Leather Brown
$PaletteHex['b'] = '#59361C'    # Dark Bark / Boot Brown
$PaletteHex['d'] = '#C49A6C'    # Sand / Dirt Path
$PaletteHex['e'] = '#9E7549'    # Dirt Shade
$PaletteHex['S'] = '#8D99AE'    # Stone Light Gray
$PaletteHex['s'] = '#5C677D'    # Stone Mid Gray
$PaletteHex['c'] = '#333A4A'    # Stone Dark Shadow
$PaletteHex['C'] = '#B8C4D4'    # Steel / Silver Highlight
$PaletteHex['U'] = '#2E7CC9'    # Water / Sapphire Blue
$PaletteHex['u'] = '#1D4E89'    # Deep Water Blue
$PaletteHex['a'] = '#70C1E8'    # Water Foam / Cyan Highlight
$PaletteHex['V'] = '#7B4B94'    # Royal Purple
$PaletteHex['v'] = '#4B2863'    # Dark Purple
$PaletteHex['F'] = '#FF6B35'    # Flame Orange
$PaletteHex['f'] = '#FFD166'    # Flame Core Yellow

$Palette = New-Object 'System.Collections.Generic.Dictionary[string,System.Drawing.Color]'
foreach ($key in $PaletteHex.Keys) {
    $hex = $PaletteHex[$key]
    if ($null -eq $hex) {
        $Palette[$key] = [System.Drawing.Color]::FromArgb(0, 0, 0, 0)
    } else {
        $Palette[$key] = [System.Drawing.ColorTranslator]::FromHtml($hex)
    }
}

function Draw-TileToBitmap {
    param(
        [System.Drawing.Bitmap]$Bmp,
        [string[]]$Rows,
        [int]$OffsetX,
        [int]$OffsetY,
        $LocalPalette
    )
    if ($Rows.Count -ne 16) {
        throw "Tile must have 16 rows, got $($Rows.Count)"
    }
    for ($y = 0; $y -lt 16; $y++) {
        $row = $Rows[$y]
        if ($row.Length -ne 16) {
            throw "Row $y must have length 16, got $($row.Length): '$row'"
        }
        for ($x = 0; $x -lt 16; $x++) {
            $ch = [string]$row[$x]
            if (-not $LocalPalette.ContainsKey($ch)) {
                throw "Unknown palette char '$ch' at ($x,$y)"
            }
            $Bmp.SetPixel($OffsetX + $x, $OffsetY + $y, $LocalPalette[$ch])
        }
    }
}

function Save-SpriteSheet {
    param(
        [string]$SheetPath,
        [string]$IndividualOutDir,
        [System.Collections.Specialized.OrderedDictionary]$Tiles,
        [int]$Columns = 4
    )
    $count = $Tiles.Count
    $rows = [int][Math]::Ceiling($count / $Columns)
    $width = $Columns * 16
    $height = $rows * 16

    $sheet = New-Object System.Drawing.Bitmap($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($sheet)
    $g.Clear([System.Drawing.Color]::Transparent)
    $g.Dispose()

    $meta = @()
    $idx = 0
    foreach ($name in $Tiles.Keys) {
        $col = $idx % $Columns
        $row = [int][Math]::Floor($idx / $Columns)
        $ox = $col * 16
        $oy = $row * 16
        $grid = $Tiles[$name]

        Draw-TileToBitmap -Bmp $sheet -Rows $grid -OffsetX $ox -OffsetY $oy -LocalPalette $Palette

        # Save individual 16x16 PNG
        $single = New-Object System.Drawing.Bitmap(16, 16, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        Draw-TileToBitmap -Bmp $single -Rows $grid -OffsetX 0 -OffsetY 0 -LocalPalette $Palette
        $single.Save((Join-Path $IndividualOutDir "$name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        $single.Dispose()

        $meta += [ordered]@{
            name = $name
            index = $idx
            col = $col
            row = $row
            x = $ox
            y = $oy
            w = 16
            h = 16
        }
        $idx++
    }

    $sheet.Save($SheetPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $sheet.Dispose()
    return $meta
}

# ==============================================================================
# 1. OVERWORLD TILESET (16x16 Medieval Fantasy)
# ==============================================================================
$Overworld = [ordered]@{}

$Overworld["grass_plain"] = @(
    "GGGGGGGGGGGGGGGG",
    "GGGlGGGGGGGGGGGG",
    "GGGGGGGGGGgGGGGG",
    "GGGGGGGGGGGGGGGG",
    "GGGGgGGGGGGGGGGG",
    "GGGGGGGGGGGlGGGG",
    "GGGGGGGGGGGGGGGG",
    "GGlGGGGGGGGGGGGG",
    "GGGGGGGGgGGGGGGG",
    "GGGGGGGGGGGGGGGG",
    "GGGGGGGGGGGGlGGG",
    "GGgGGGGGGGGGGGGG",
    "GGGGGGGGGGGGGGGG",
    "GGGGGlGGGGGGGGGG",
    "GGGGGGGGGGgGGGGG",
    "GGGGGGGGGGGGGGGG"
)

$Overworld["grass_flowers"] = @(
    "GGGGGGGGGGGGGGGG",
    "GGGWGGGGGGGGGGGG",
    "GGWYWGgGGGGGGGGG",
    "GGGWGGGGGGGGGGGG",
    "GGGgGGGGGGGYGGGG",
    "GGGGGGGGGGYRYGGG",
    "GGGGGGGGGGGYGGGG",
    "GGGGGGGGGGGgGGGG",
    "GGGGGGGGGGGGGGGG",
    "GGGlGGGGGGGGGGGG",
    "GGGGGGGGGGGGGGGG",
    "GGGGWGGGGGGGGGGG",
    "GGGWaWGGGGGlGGGG",
    "GGGGWGGGGGGGGGGG",
    "GGGGgGGGGGGGGGGG",
    "GGGGGGGGGGGGGGGG"
)

$Overworld["dirt_path"] = @(
    "dddddddddddddddd",
    "ddedddddddddeddd",
    "dddddddddddddddd",
    "ddddeddddddddddd",
    "ddddddddddeddddd",
    "dddddddddddddddd",
    "dedddddddddddddd",
    "ddddddddddddeddd",
    "dddddedddddddddd",
    "dddddddddddddddd",
    "ddddddddddeddddd",
    "ddeddddddddddddd",
    "dddddddddddddddd",
    "ddddddedddddeddd",
    "dddddddddddddddd",
    "ddeddddddddddddd"
)

$Overworld["cobblestone"] = @(
    "cSSSSScSSSSSScSS",
    "SSCCSScSSCCSScSS",
    "SSSSSScSSSSSScSS",
    "sssssscsssssscsc",
    "cccccccccccccccc",
    "SScSSSSSScSSSSSc",
    "SScSSCCSScSSCCSc",
    "SScSSSSSScSSSSSc",
    "sscsssssscsssssc",
    "cccccccccccccccc",
    "SSSSScSSSSSScSSS",
    "SCCSScSSCCSScSCS",
    "SSSSScSSSSSScSSS",
    "ssssscsssssscsss",
    "cccccccccccccccc",
    "SScSSSSSScSSSSSc"
)

$Overworld["water_1"] = @(
    "UUUUUUUUUUUUUUUU",
    "UUaaUUUUUUUUUUUU",
    "UUUUUUUUUUuUUUUU",
    "UUUUUUUUUUUUUUUU",
    "UUUUUUUaaaUUUUUU",
    "UUuUUUUUUUUUUUUU",
    "UUUUUUUUUUUUUUUU",
    "UUUUUUUUUUUUaaUU",
    "UUUaaUUUUUUUUUUU",
    "UUUUUUUUUuUUUUUU",
    "UUUUUUUUUUUUUUUU",
    "UUUUUUUUUaaUUUUU",
    "UuUUUUUUUUUUUUUU",
    "UUUUUUUUUUUUUUUU",
    "UUUUaaUUUUUUUuUU",
    "UUUUUUUUUUUUUUUU"
)

$Overworld["water_2"] = @(
    "UUUUUUUUUUUUUUUU",
    "UUUUUUUUaaUUUUUU",
    "UUuUUUUUUUUUUUUU",
    "UUUUUUUUUUUUUUUU",
    "UUaaUUUUUUUUuUUU",
    "UUUUUUUUUUUUUUUU",
    "UUUUUUUUUUUaaUUU",
    "UUUUuUUUUUUUUUUU",
    "UUUUUUUUUUUUUUUU",
    "UUUUUaaaUUUUUUUU",
    "UUUUUUUUUUUUUuUU",
    "UUaaUUUUUUUUUUUU",
    "UUUUUUUUUUUUUUUU",
    "UUUUUUUUaaUUUUUU",
    "UUUuUUUUUUUUUUUU",
    "UUUUUUUUUUUUUUUU"
)

$Overworld["bridge_h"] = @(
    "bbbbbbbbbbbbbbbb",
    "KBBBBBBBBBBBBBBK",
    "bBbBbBbBbBbBbBbB",
    "BBBBBBBBBBBBBBBB",
    "bBdbBdbBdbBdbBdb",
    "BBBBBBBBBBBBBBBB",
    "bBbBbBbBbBbBbBbB",
    "BBBBBBBBBBBBBBBB",
    "bBbBbBbBbBbBbBbB",
    "BBBBBBBBBBBBBBBB",
    "bBdbBdbBdbBdbBdb",
    "BBBBBBBBBBBBBBBB",
    "bBbBbBbBbBbBbBbB",
    "KBBBBBBBBBBBBBBK",
    "bbbbbbbbbbbbbbbb",
    "uuuuuuuuuuuuuuuu"
)

$Overworld["tree_oak"] = @(
    "GGGGKKKKKKKKGGGG",
    "GGKKllGGGGGGKKGG",
    "GKllGGGGllGGGGKG",
    "KllGGGGllllGGGGK",
    "KlGGGGGGllGGgGGK",
    "KGGGGllGGGGggGGK",
    "KGGllllGGGgggGGK",
    "KGGGllGGgggggGGK",
    "KGgGGGGgggggggGK",
    "KgggGGggggggggGK",
    "GKggggggggggggKG",
    "GGKKggggggggKKGG",
    "GGGGKKbBBbKKGGGG",
    "GGGGGKbBBbKGGGGG",
    "GGGGGKbBBbKGGGGG",
    "GGGGgKKKKKKgGGGG"
)

$Overworld["mountain_rock"] = @(
    "KKKKKKccccKKKKKK",
    "KSSCCSSSSssccssK",
    "KSCSSSSSsssccssK",
    "KSSSSSSssssccssK",
    "KSSsssccsssccssK",
    "KssccKSSCCSScssK",
    "KscKSSCCSSSScssK",
    "KscKSSSSSSSscssK",
    "KscKSSsssSSscssK",
    "KccKssccssscccsK",
    "KccKscKSSCCSScsK",
    "KscKscKSSSSSscsK",
    "KssKscKSSsssscsK",
    "KssKccKsssscccsK",
    "KccKccKccccccccK",
    "KKKKKKKKKKKKKKKK"
)

$Overworld["cave_entrance"] = @(
    "KSSCCSSSSssccssK",
    "KSCSSSSSsssccssK",
    "KSSSSKKKKKKssssK",
    "KSSKKccccccKKssK",
    "KSKccKKKKKKccKsK",
    "KSKcKKKKKKKKcKsK",
    "KKcKKKKKKKKKKcKK",
    "KcKKKKKKKKKKKKcK",
    "KcKKKKKKKKKKKKcK",
    "KcKKKKKKKKKKKKcK",
    "KcKKKKKKKKKKKKcK",
    "KcKKKKKKKKKKKKcK",
    "KcKKKKKKKKKKKKcK",
    "KcKKKKKKKKKKKKcK",
    "KcKKKKKKKKKKKKcK",
    "KKddddddddddddKK"
)

$Overworld["castle_wall"] = @(
    "KKKKGGGGGGGGKKKK",
    "KCCKGGGGGGGGKCCK",
    "KSSKKKKKKKKKKSSK",
    "KSSCCSScSSCCSSSK",
    "KSSSSSScSSSSSSSK",
    "KsssssscsssssssK",
    "KccccccccccccccK",
    "KSScSSSSSScSSSSK",
    "KSScSSCCSScSSCSK",
    "KSScSSSSSScSSSSK",
    "KsscssssscsssssK",
    "KccccccccccccccK",
    "KSSSSSScSSSSSSSK",
    "KSSCCSScSSCCSSSK",
    "KsssssscsssssssK",
    "KKKKKKKKKKKKKKKK"
)

$Overworld["bush_cuttable"] = @(
    "GGGGGGGGGGGGGGGG",
    "GGGGGKKKKKKGGGGG",
    "GGGKKllGGllKKGGG",
    "GGKllGGllGGllKGG",
    "GKllGllGGllGGGK.",
    "GKGGllGGGGllGGKG",
    "KGGGGGGggGGGGGGK",
    "KGGggGggggGggGGK",
    "KGGggggggggggGGK",
    "KGggggggggggggGK",
    "KGggggggggggggGK",
    "GKggggggggggggKG",
    "GGKKggggggggKKGG",
    "GGGGKKKKKKKKGGGG",
    "GGGGggggggggGGGG",
    "GGGGGGGGGGGGGGGG"
)
# Fix row 4 last char to G for clean grass background
$Overworld["bush_cuttable"][4] = "GKllGllGGllGGGKG"

$Overworld["wooden_door"] = @(
    "KccccccccccccccK",
    "KcKKKKKKKKKKKKcK",
    "KcKBBBBBBBBBBKcK",
    "KcKBbBBBBBBbBKcK",
    "KcKBbBBbBBBbBKcK",
    "KcKBbBBbBBBbBKcK",
    "KcKbbbbbbbbbbKcK",
    "KcKBbBBbBBBbBKcK",
    "KcKBbBBbBYYbBKcK",
    "KcKBbBBbBYObBKcK",
    "KcKBbBBbBBBbBKcK",
    "KcKbbbbbbbbbbKcK",
    "KcKBbBBbBBBbBKcK",
    "KcKBbBBbBBBbBKcK",
    "KcKBBBBBBBBBBKcK",
    "KKKKKKKKKKKKKKKK"
)

$Overworld["signpost"] = @(
    "GGGGGGGGGGGGGGGG",
    "GGKKKKKKKKKKKKGG",
    "GKBBBBBBBBBBBBKG",
    "GKBddddddddddBKG",
    "GKBdbbbddbbbdBKG",
    "GKBddddddddddBKG",
    "GKBdbbbbbbdddBKG",
    "GKBddddddddddBKG",
    "GKBBBBBBBBBBBBKG",
    "GGKKKKKKKKKKKKGG",
    "GGGGGGKBBKGGGGGG",
    "GGGGGGKBbKGGGGGG",
    "GGGGGGKBbKGGGGGG",
    "GGGGGGKBbKGGGGGG",
    "GGGGGgKKKKgGGGGG",
    "GGGGGGGGGGGGGGGG"
)

$Overworld["chest_closed"] = @(
    "GGGGGGGGGGGGGGGG",
    "GGGGGGGGGGGGGGGG",
    "GGKKKKKKKKKKKKGG",
    "GKYYOOOOOOOOYYKG",
    "GKYBBBBBBBBBBYKG",
    "GKOBBBBBBBBBBOkG",
    "GKObbbbbbbbbbOKG",
    "GKKKKKKKKKKKKKKG",
    "GKYBBBBYYBBBBYKG",
    "GKOBBBBYOBBBBOKG",
    "GKOBBBBYYBBBBOKG",
    "GKOBBBBBBBBBBOKG",
    "GKYbbbbbbbbbbYKG",
    "GGKKKKKKKKKKKKGG",
    "GGGggggggggggGGG",
    "GGGGGGGGGGGGGGGG"
)
$Overworld["chest_closed"][5] = "GKOBBBBBBBBBBOkG".Replace("k","K")

$Overworld["chest_open"] = @(
    "GGGGGGGGGGGGGGGG",
    "GGKKKKKKKKKKKKGG",
    "GKYYOOOOOOOOYYKG",
    "GKYbbbbbbbbbbYKG",
    "GKObKKKKKKKKbOKG",
    "GKKKKKKKKKKKKKKG",
    "GKOKKKfYYfKKKOKG",
    "GKYKKfYYYYfKKYKG",
    "GKOBBBYYYYBBBOKG",
    "GKOBBBBYYBBBBOKG",
    "GKOBBBBBBBBBBOKG",
    "GKOBBBBBBBBBBOKG",
    "GKYbbbbbbbbbbYKG",
    "GGKKKKKKKKKKKKGG",
    "GGGggggggggggGGG",
    "GGGGGGGGGGGGGGGG"
)

# ==============================================================================
# 2. DUNGEON TILESET (16x16 Stone Fortress)
# ==============================================================================
$Dungeon = [ordered]@{}

$Dungeon["floor_stone"] = @(
    "cccccccccccccccc",
    "cSSSSSSscSSSSSSc",
    "cSsssssscSsssssc",
    "cSsssssscSsssssc",
    "cSsssssscSsssssc",
    "cSsssssscSsssssc",
    "cssssssscssssssc",
    "cccccccccccccccc",
    "cSSSscSSSSSSscSc",
    "csssscSsssssscsc",
    "csssscSsssssscsc",
    "csssscSsssssscsc",
    "csssscSsssssscsc",
    "csssscSsssssscsc",
    "csssscssssssscsc",
    "cccccccccccccccc"
)

$Dungeon["floor_cracked"] = @(
    "cccccccccccccccc",
    "cSSSSSSscSSSSSSc",
    "cSssKssscSsssssc",
    "cSsssKsscSsssssc",
    "cSsssKKscSsssssc",
    "cSssssKscSsssssc",
    "csssssKscssssssc",
    "cccccccccccccccc",
    "cSSSscSSKSSSscSc",
    "csssscSssKssscsc",
    "csssscSsssKsscsc",
    "csssscSssKssscsc",
    "csssscSsssssscsc",
    "csssscSsssssscsc",
    "csssscssssssscsc",
    "cccccccccccccccc"
)

$Dungeon["wall_brick"] = @(
    "KKKKKKKKKKKKKKKK",
    "KCCCCCCSKCCCCCCK",
    "KSSSSSScKSSSSSSK",
    "KSSSSSScKSSSSSSK",
    "KsssssscKssssssK",
    "KKKKKKKKKKKKKKKK",
    "KCCSKCCCCCCSKCCK",
    "KSScKSSSSSScKSSK",
    "KSScKSSSSSScKSSK",
    "KsscKsssssscKssK",
    "KKKKKKKKKKKKKKKK",
    "KCCCCCCSKCCCCCCK",
    "KSSSSSScKSSSSSSK",
    "KsssssscKssssssK",
    "KccccccccccccccK",
    "KKKKKKKKKKKKKKKK"
)

$Dungeon["wall_torch_1"] = @(
    "KKKKKKKKKKKKKKKK",
    "KCCCCCCSKCCCCCCK",
    "KSSSSSKFFKSSSSSK",
    "KSSSSKFYFFKSSSSK",
    "KssssKFYfFKssssK",
    "KKKKKKKFFKKKKKKK",
    "KCCSKCCKKCCSKCCK",
    "KSScKSSBBSScKSSK",
    "KSScKSSbbSScKSSK",
    "KsscKssBBsscKssK",
    "KKKKKKKKKKKKKKKK",
    "KCCCCCCSKCCCCCCK",
    "KSSSSSScKSSSSSSK",
    "KsssssscKssssssK",
    "KccccccccccccccK",
    "KKKKKKKKKKKKKKKK"
)

$Dungeon["wall_torch_2"] = @(
    "KKKKKKKKKKKKKKKK",
    "KCCCCCKFKCCCCCCK",
    "KSSSSKFFFKSSSSSK",
    "KSSSSKFfYFKSSSSK",
    "KssssKFYFFKssssK",
    "KKKKKKKFFKKKKKKK",
    "KCCSKCCKKCCSKCCK",
    "KSScKSSBBSScKSSK",
    "KSScKSSbbSScKSSK",
    "KsscKssBBsscKssK",
    "KKKKKKKKKKKKKKKK",
    "KCCCCCCSKCCCCCCK",
    "KSSSSSScKSSSSSSK",
    "KsssssscKssssssK",
    "KccccccccccccccK",
    "KKKKKKKKKKKKKKKK"
)

$Dungeon["iron_gate"] = @(
    "KKKKKKKKKKKKKKKK",
    "KCCKKKKKKKKKKCCK",
    "KSSKcCKcCKcCKSSK",
    "KSSKcCKcCKcCKSSK",
    "KSSKcCKcCKcCKSSK",
    "KSSKCCCCCCCCKSSK",
    "KSSKcCKcCKcCKSSK",
    "KSSKcCKYYKcCKSSK",
    "KSSKcCKYOKcCKSSK",
    "KSSKcCKcCKcCKSSK",
    "KSSKCCCCCCCCKSSK",
    "KSSKcCKcCKcCKSSK",
    "KSSKcCKcCKcCKSSK",
    "KSSKcCKcCKcCKSSK",
    "KssKKKKKKKKKKssK",
    "KKKKKKKKKKKKKKKK"
)

$Dungeon["boss_door"] = @(
    "KKKKKKKKKKKKKKKK",
    "KYYKKKKKKKKKKYYK",
    "KYOKrrrrrrrrKOYK",
    "KYOKrRRRRRRrKOYK",
    "KYOKrRYYYYRrKOYK",
    "KYOKrRYKKYRrKOYK",
    "KYOKrRYKKYRrKOYK",
    "KYOKrRYYYYRrKOYK",
    "KYOKrRRYYRRrKOYK",
    "KYOKrRRRRRRrKOYK",
    "KYOKrRYYYYRrKOYK",
    "KYOKrRRRRRRrKOYK",
    "KYOKrRRRRRRrKOYK",
    "KYOKrrrrrrrrKOYK",
    "KYYKKKKKKKKKKYYK",
    "KKKKKKKKKKKKKKKK"
)

$Dungeon["stairs_down"] = @(
    "KKKKKKKKKKKKKKKK",
    "KCCCCCCCCCCCCCCK",
    "KSSSSSSSSSSSSSSK",
    "KccccccccccccccK",
    "KKSSSSSSSSSSSSKK",
    "KKssssssssssssKK",
    "KKccccccccccccKK",
    "KKKssssssssssKKK",
    "KKKccccccccccKKK",
    "KKKKccccccccKKKK",
    "KKKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKKK",
    "KKKKKKKKKKKKKKKK"
)

$Dungeon["pressure_plate"] = @(
    "cccccccccccccccc",
    "cSSSSSSSSSSSSSSc",
    "cSKKKKKKKKKKKKSc",
    "cSKCCCCCCCCCCKSc",
    "cSKCSSSSSSSSCKSc",
    "cSKCSssssssSCKSc",
    "cSKCSsYYYYsSCKSc",
    "cSKCSsYOOYsSCKSc",
    "cSKCSsYOOYsSCKSc",
    "cSKCSsYYYYsSCKSc",
    "cSKCSssssssSCKSc",
    "cSKCSSSSSSSSCKSc",
    "cSKccccccccccKSc",
    "cSKKKKKKKKKKKKSc",
    "cSssssssssssssSc",
    "cccccccccccccccc"
)

$Dungeon["spike_trap"] = @(
    "cccccccccccccccc",
    "cSssssKssKssssSc",
    "cSsssKCKKCKsssSc",
    "cSsssKCSKCSsssSc",
    "cSssKCCSKCCSssSc",
    "cSssKKKKKKKKssSc",
    "cSssssssssssssSc",
    "cSssssssssssssSc",
    "cSssssKssKssssSc",
    "cSsssKCKKCKsssSc",
    "cSsssKCSKCSsssSc",
    "cSssKCCSKCCSssSc",
    "cSssKKKKKKKKssSc",
    "cSssssssssssssSc",
    "cSssssssssssssSc",
    "cccccccccccccccc"
)

$Dungeon["statue_pillar"] = @(
    "ccccKKKKKKKKcccc",
    "cccKCCCCCCCCKccc",
    "ccKCSSSSSSSSCKcc",
    "ccKCSKCSSKCSCKcc",
    "ccKCSSSSSSSSCKcc",
    "cccKCSSKKSSCKccc",
    "ccccKKSSSSKKcccc",
    "cccKCCSSSSCCKccc",
    "ccKCSSSSSSSSCKcc",
    "ccKCSssssssSCKcc",
    "ccKCSssssssSCKcc",
    "cccKKssssssKKccc",
    "ccKCCSSSSSSCCKcc",
    "ccKSSSSSSSSSSKcc",
    "ccKccccccccccKcc",
    "ccKKKKKKKKKKKKcc"
)

$Dungeon["pit_chasm"] = @(
    "cccccccccccccccc",
    "cKKKKKKKKKKKKKKc",
    "cKccccccccccccKc",
    "cKcKKKKKKKKKKcKc",
    "cKcKKKKKKKKKKcKc",
    "cKcKKKKKKKKKKcKc",
    "cKcKKKKKKKKKKcKc",
    "cKcKKKKKKKKKKcKc",
    "cKcKKKKKKKKKKcKc",
    "cKcKKKKKKKKKKcKc",
    "cKcKKKKKKKKKKcKc",
    "cKcKKKKKKKKKKcKc",
    "cKcKKKKKKKKKKcKc",
    "cKccccccccccccKc",
    "cKKKKKKKKKKKKKKc",
    "cccccccccccccccc"
)

# ==============================================================================
# 3. HERO SPRITES (16x16 Medieval Adventurer)
# ==============================================================================
$Hero = [ordered]@{}

$Hero["down_1"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTlTTlTTK...",
    "...KYYYYYYYYK...",
    "...KYPppppPYK...",
    "...KPKPPPPKPK...",
    "....KPPPPPPK....",
    "...KKTTTTTTKK...",
    "..KTTKTTTTKBBK..",
    "..KTTKTTTTKBYK..",
    "..KPKKBBBBKBBK..",
    "...KKtTTTTtKK...",
    "....KtTTTTtK....",
    "....KbbKKbbK....",
    "....KbbK.KbbK...",
    "....KKKK.KKKK..."
)

$Hero["down_2"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTlTTlTTK...",
    "...KYYYYYYYYK...",
    "...KYPppppPYK...",
    "...KPKPPPPKPK...",
    "....KPPPPPPK....",
    "...KKTTTTTTKK...",
    "..KBBKTTTTKTTK..",
    "..KBYKTTTTKTTK..",
    "..KBBKBBBBKKPK..",
    "...KKtTTTTtKK...",
    "....KtTTTTtK....",
    "...KbbK..KbbK...",
    "...KbbK..KbbK...",
    "...KKKK..KKKK..."
)

$Hero["up_1"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTTTTTTTK...",
    "...KTTttttTTK...",
    "...KYYYYYYYYK...",
    "...KYYYYYYYYK...",
    "....KYYYYYYK....",
    "...KKTTTTTTKK...",
    "..KTTKTTTTKTTK..",
    "..KTTKTTTTKTTK..",
    "..KPKKBBBBKKPK..",
    "...KKtTTTTtKK...",
    "....KtTTTTtK....",
    "....KbbKKbbK....",
    "....KbbK.KbbK...",
    "....KKKK.KKKK..."
)

$Hero["up_2"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTTTTTTTK...",
    "...KTTttttTTK...",
    "...KYYYYYYYYK...",
    "...KYYYYYYYYK...",
    "....KYYYYYYK....",
    "...KKTTTTTTKK...",
    "..KTTKTTTTKTTK..",
    "..KTTKTTTTKTTK..",
    "..KPKKBBBBKKPK..",
    "...KKtTTTTtKK...",
    "....KtTTTTtK....",
    "...KbbK..KbbK...",
    "...KbbK..KbbK...",
    "...KKKK..KKKK..."
)

$Hero["right_1"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTTlTTTTK...",
    "...KYYYYYYYYK...",
    "....KYYPPPPK....",
    "....KYPPPKPK....",
    ".....KPPPPK.....",
    "....KKTTTTKK....",
    "...KTTKTTKBBK...",
    "...KTTKTTKBYK...",
    "...KPKKBBKBBK...",
    "....KKtTTtKK....",
    ".....KtTTtK.....",
    "....KbbKKbbK....",
    "....KbbK.KbbK...",
    "....KKKK.KKKK..."
)

$Hero["right_2"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTTlTTTTK...",
    "...KYYYYYYYYK...",
    "....KYYPPPPK....",
    "....KYPPPKPK....",
    ".....KPPPPK.....",
    "....KKTTTTKK....",
    "...KTTKTTKBBK...",
    "...KTTKTTKBYK...",
    "...KPKKBBKBBK...",
    "....KKtTTtKK....",
    ".....KtTTtK.....",
    ".....KbbKbbK....",
    ".....KbbKbbK....",
    ".....KKKKKKK...."
)

$Hero["left_1"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTTTlTTTK...",
    "...KYYYYYYYYK...",
    "....KPPPPYYK....",
    "....KPKPPPYK....",
    ".....KPPPPK.....",
    "....KKTTTTKK....",
    "...KBBKTTKTTK...",
    "...KYBKTTKTTK...",
    "...KBBKBBKKPK...",
    "....KKtTTtKK....",
    ".....KtTTtK.....",
    "....KbbKKbbK....",
    "...KbbK.KbbK....",
    "...KKKK.KKKK...."
)

$Hero["left_2"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTTTlTTTK...",
    "...KYYYYYYYYK...",
    "....KPPPPYYK....",
    "....KPKPPPYK....",
    ".....KPPPPK.....",
    "....KKTTTTKK....",
    "...KBBKTTKTTK...",
    "...KYBKTTKTTK...",
    "...KBBKBBKKPK...",
    "....KKtTTtKK....",
    ".....KtTTtK.....",
    "....KbbKbbK.....",
    "....KbbKbbK.....",
    "....KKKKKKK....."
)

$Hero["attack_down"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTlTTlTTK...",
    "...KYYYYYYYYK...",
    "...KPKPPPPKPK...",
    "....KPPPPPPK....",
    "...KKTTTTTTKK...",
    "..KTTKTTTTKBBK..",
    "..KPKKBBBBKBYK..",
    "..KYKtTTTTtBBK..",
    ".KYYKtTTTTtKK...",
    "..KCKKbbKbbK....",
    "..KCKKKKKKKK....",
    "..KCK...........",
    "..KCK...........",
    "...K............"
)

$Hero["attack_right"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTTlTTTTK...",
    "...KYYYYYYYYK...",
    "....KYYPPPPK....",
    "....KYPPPKPK....",
    ".....KPPPPK.....",
    "....KKTTTTKK....",
    "...KTTKTTKPKY...",
    "...KTTKBBKKYYCCK",
    "...KPKKBBKKYCCCK",
    "....KKtTTtKKY...",
    "....KbbKKbbK....",
    "....KbbK.KbbK...",
    "....KKKK.KKKK...",
    "................"
)

$Hero["attack_left"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTTTlTTTK...",
    "...KYYYYYYYYK...",
    "....KPPPPYYK....",
    "....KPKPPPYK....",
    ".....KPPPPK.....",
    "....KKTTTTKK....",
    "...YKPKTTKTTK...",
    "KCCYYKKBBKTTK...",
    "KCCCYKKBBKKPK...",
    "...YKKtTTtKK....",
    "....KbbKKbbK....",
    "...KbbK.KbbK....",
    "...KKKK.KKKK....",
    "................"
)

$Hero["attack_up"] = @(
    "....K...........",
    "...KCK..........",
    "...KCK..........",
    "..KYYKK.KKKK....",
    "...KYKTTTTTTK...",
    "...KPKTTTTTTK...",
    "...KTTYYYYYYK...",
    "...KTTYYYYYYK...",
    "...KKTTTTTTKK...",
    "...KTTKTTTTKTTK.",
    "...KTTKBBBBKKPK.",
    "....KKtTTTTtKK..",
    ".....KtTTTTtK...",
    ".....KbbKKbbK...",
    ".....KbbK.KbbK..",
    ".....KKKK.KKKK.."
)

$Hero["victory"] = @(
    ".....KKKKKK.....",
    "....KTTTTTTK....",
    "...KTTlTTlTTK...",
    "..KKYYYYYYYYKK..",
    ".KPKYPppppPYKPK.",
    ".KPKPKPPPPKPKPK.",
    "..KTTKPPPPKTTK..",
    "...KKTTTTTTKK...",
    "....KTTTTTTK....",
    "....KBBBBBBK....",
    "....KtTTTTtK....",
    "....KtTTTTtK....",
    "....KbbKKbbK....",
    "....KbbKKbbK....",
    "....KKKKKKKK....",
    "................"
)

# ==============================================================================
# 4. ENEMY SPRITES (16x16 Medieval Fantasy Monsters, 2 frames each)
# ==============================================================================
$Enemies = [ordered]@{}

$Enemies["slime_green_1"] = @(
    "................",
    "................",
    "................",
    ".....KKKKKK.....",
    "...KKllGGGGKK...",
    "..KllGGGGGGGGK..",
    ".KllGGGGGGGGGGK.",
    ".KlGGGGGGGGGGGK.",
    ".KGGKWWGGKWWGGK.",
    ".KGGKWKGGKWKGGK.",
    ".KGGGGGGGGGGGGK.",
    ".KGggggggggggGK.",
    "..KggggggggggK..",
    "..KKKKKKKKKKKK..",
    "................",
    "................"
)

$Enemies["slime_green_2"] = @(
    "................",
    "................",
    "................",
    "................",
    "................",
    "....KKKKKKKK....",
    "..KKllGGGGGGKK..",
    ".KllGGGGGGGGGGK.",
    "KllGGGGGGGGGGGGK",
    "KGGGKWWGGKWWGGGK",
    "KGGGKWKGGKWKGGGK",
    "KGggggggggggggGK",
    ".KggggggggggggK.",
    ".KKKKKKKKKKKKKK.",
    "................",
    "................"
)

$Enemies["skeleton_1"] = @(
    ".....KKKKKK.....",
    "....KWWWWWWK....",
    "...KWWWWWWWWK...",
    "...KWKKWWKKWK...",
    "...KWKKWWKKWK...",
    "....KWWKKWWK....",
    "....KWKWKWK.....",
    "...KKWWWWWWKK...",
    "..KWWKWKKWKWWK..",
    "..KWKKWWWWKKWK..",
    "...KKKWKKWKKK...",
    "....KWWWWWWK....",
    "....KWK..KWK....",
    "....KWK..KWK....",
    "...KWWK..KWWK...",
    "...KKKK..KKKK..."
)

$Enemies["skeleton_2"] = @(
    ".....KKKKKK.....",
    "....KWWWWWWK....",
    "...KWWWWWWWWK...",
    "...KWKKWWKKWK...",
    "...KWKKWWKKWK...",
    "....KWWKKWWK....",
    "....KWKWKWK.....",
    "...KKWWWWWWKK...",
    "..KWWKWKKWKWWK..",
    "..KWWKWWWWKWWK..",
    "...KKKWKKWKKK...",
    "....KWWWWWWK....",
    ".....KWKKWK.....",
    ".....KWKKWK.....",
    "....KWWKKWWK....",
    "....KKKKKKKK...."
)

$Enemies["goblin_1"] = @(
    "....KKKKKKKK....",
    "...KGGGGGGGGK...",
    ".KKGGlGGGGlGGKK.",
    "KGGGGGGGGGGGGGGK",
    ".KKGRKGGGGRKGKK.",
    "...KGGGGGGGGK...",
    "....KGGWWGGK....",
    "...KKBBBBBBKK...",
    "..KGGKBBBBKGGK..",
    "..KGGKBBBBKGGK..",
    "...KKKbbbbKKK...",
    "....KbbbbbbK....",
    "....KGGKKGGK....",
    "....KbbK.KbbK...",
    "....KKKK.KKKK...",
    "................"
)

$Enemies["goblin_2"] = @(
    "....KKKKKKKK....",
    "...KGGGGGGGGK...",
    ".KKGGlGGGGlGGKK.",
    "KGGGGGGGGGGGGGGK",
    ".KKGRKGGGGRKGKK.",
    "...KGGGGGGGGK...",
    "....KGGWWGGK....",
    "...KKBBBBBBKK...",
    "..KGGKBBBBKGGK..",
    "..KGGKBBBBKGGK..",
    "...KKKbbbbKKK...",
    "....KbbbbbbK....",
    "...KGGK..KGGK...",
    "...KbbK..KbbK...",
    "...KKKK..KKKK...",
    "................"
)

$Enemies["bat_1"] = @(
    "................",
    "................",
    "KK............KK",
    "KvK...KKKK...KvK",
    "KvvK.KvvvvK.KvvK",
    "KvvvKKvvvvKKvvvK",
    ".KvvvKvRvRKvvvK.",
    ".KvvvKvvvvKvvvK.",
    "..KvvKWWWWKvvK..",
    "...KKKvvvvKKK...",
    ".....KvvvvK.....",
    "......KKKK......",
    "................",
    "................",
    "................",
    "................"
)

$Enemies["bat_2"] = @(
    "................",
    "................",
    "................",
    "......KKKK......",
    ".....KvvvvK.....",
    "....KKvRvRKK....",
    "..KKvvKvvKvvKK..",
    ".KvvvKKWWKKvvvK.",
    "KvvvK.KvvK.KvvvK",
    "KvvK..KKKK..KvvK",
    "KvK..........KvK",
    "KK............KK",
    "................",
    "................",
    "................",
    "................"
)

$Enemies["dark_knight_1"] = @(
    ".....KKRRKK.....",
    "....KRRRRRRK....",
    "...KCCCCCCCCK...",
    "...KCSSSSSSCK...",
    "...KCKRKKRKCK...",
    "...KCSSKKSSCK...",
    "....KCCCCCCK....",
    "..KKCCCCCCCCKK..",
    ".KCSKCSSSSCKCCK.",
    ".KCSKCSSSSCKCRK.",
    ".KSSKCCCCCCKCCK.",
    "..KKKssssssKKK..",
    "....KssKKssK....",
    "....KccKKccK....",
    "....KccK.KccK...",
    "....KKKK.KKKK..."
)

$Enemies["dark_knight_2"] = @(
    ".....KKRRKK.....",
    "....KRRRRRRK....",
    "...KCCCCCCCCK...",
    "...KCSSSSSSCK...",
    "...KCKRKKRKCK...",
    "...KCSSKKSSCK...",
    "....KCCCCCCK....",
    "..KKCCCCCCCCKK..",
    ".KCCKCSSSSCKCSK.",
    ".KCRKCSSSSCKCSK.",
    ".KCCKCCCCCCKSSK.",
    "..KKKssssssKKK..",
    "...KssK..KssK...",
    "...KccK..KccK...",
    "...KccK..KccK...",
    "...KKKK..KKKK..."
)

$Enemies["fire_slime_1"] = @(
    "................",
    ".......KK.......",
    "......KFFK......",
    ".....KFffFK.....",
    "...KKFFRRFFKK...",
    "..KFFRRRRRRRRK..",
    ".KFRRRRRRRRRRRK.",
    ".KRRRfRRRRfRRRK.",
    ".KRRKYYRRKYYRRK.",
    ".KRRKYKRRKYKRRK.",
    ".KRRRRRRRRRRRRK.",
    ".KRrrrrrrrrrrRK.",
    "..KrrrrrrrrrrK..",
    "..KKKKKKKKKKKK..",
    "................",
    "................"
)

$Enemies["fire_slime_2"] = @(
    "................",
    "................",
    "......KK........",
    ".....KFFK.......",
    "....KKffFKK.....",
    "...KFFRRRRFFK...",
    "..KFRRRRRRRRRK..",
    ".KFRRRRRRRRRRRK.",
    "KRRRKYYRRKYYRRRK",
    "KRRRKYKRRKYKRRRK",
    "KRRRRRRRRRRRRRRK",
    "KRrrrrrrrrrrrrRK",
    ".KrrrrrrrrrrrrK.",
    ".KKKKKKKKKKKKKK.",
    "................",
    "................"
)

# ==============================================================================
# 5. ITEMS & UI SPRITES (16x16)
# ==============================================================================
$Items = [ordered]@{}

$Items["heart_full"] = @(
    "................",
    "................",
    "..KKKK....KKKK..",
    ".KRRRRK..KRRRRK.",
    "KRRWWRRKRRRRRRRK",
    "KRRWRRRRRRRRRRRK",
    "KRRRRRRRRRRRRRRK",
    "KRRRRRRRRRRRRrrK",
    ".KRRRRRRRRRRrrK.",
    "..KRRRRRRRRrrK..",
    "...KRRRRRRrrK...",
    "....KRRRRrrK....",
    ".....KRRrrK.....",
    "......KrrK......",
    ".......KK.......",
    "................"
)

$Items["heart_half"] = @(
    "................",
    "................",
    "..KKKK....KKKK..",
    ".KRRRRK..KccccK.",
    "KRRWWRRKcccccccc",
    "KRRWRRRKcccccccK",
    "KRRRRRRKcccccccK",
    "KRRRRRRKcccccccK",
    ".KRRRRRKccccccK.",
    "..KRRRRKcccccK..",
    "...KRRRKccccK...",
    "....KRRKcccK....",
    ".....KRKccK.....",
    "......KKcK......",
    ".......KK.......",
    "................"
)
$Items["heart_half"][4] = "KRRWWRRKccccccKK"

$Items["heart_empty"] = @(
    "................",
    "................",
    "..KKKK....KKKK..",
    ".KccccK..KccccK.",
    "KccccccKKccccccK",
    "KccccccccccccccK",
    "KccccccccccccccK",
    "KccccccccccccccK",
    ".KccccccccccccK.",
    "..KccccccccccK..",
    "...KccccccccK...",
    "....KccccccK....",
    ".....KccccK.....",
    "......KccK......",
    ".......KK.......",
    "................"
)

$Items["gem_emerald"] = @(
    "................",
    ".......KK.......",
    "......KllK......",
    ".....KlWWlK.....",
    "....KlWGGGlK....",
    "...KlGGGGGGGK...",
    "...KGGGGGGGGK...",
    "...KGGGGGGGgK...",
    "...KGGGGGGggK...",
    "...KGGGGGgggK...",
    "....KGGGgggK....",
    ".....KGgggK.....",
    "......KggK......",
    ".......KK.......",
    "................",
    "................"
)

$Items["gem_gold"] = @(
    "................",
    ".....KKKKKK.....",
    "...KKYYYYYYKK...",
    "..KYYWWYYYYYYK..",
    ".KYYWYYYYYYYYOK.",
    ".KYYYYYOOYYYYOK.",
    ".KYYYYOYYOYYYOK.",
    ".KYYYYOYYOYYYOK.",
    ".KYYYYOYYOYYYOK.",
    ".KYYYYYOOYYYYOK.",
    ".KYYYYYYYYYYOOK.",
    "..KYYYYYYYYOOK..",
    "...KKOOOOOOKK...",
    ".....KKKKKK.....",
    "................",
    "................"
)

$Items["sword_iron"] = @(
    "............KKK.",
    "...........KCCCK",
    "..........KCCWCK",
    ".........KCCWCK.",
    "........KCCWCK..",
    ".......KCCWCK...",
    "......KCCWCK....",
    "..KK.KCCWCK.....",
    "..KYYKCWCK......",
    "...KYYCCK.......",
    "...KBBYYK.......",
    "..KBBKYYK.......",
    ".KYYK..KK.......",
    ".KYYK...........",
    "..KK............",
    "................"
)

$Items["shield_kite"] = @(
    "................",
    "..KKKKKKKKKKKK..",
    ".KYYYYYYYYYYYYK.",
    ".KYBBBBBBBBBBYK.",
    ".KYBBYYYYYYBBYK.",
    ".KYBBYBBBBYBBYK.",
    ".KYBBYBBBBYBBYK.",
    ".KYBBYYYYYYBBYK.",
    "..KYBBBBBBBBYK..",
    "..KYBBbBBbBBYK..",
    "...KYBBBBBBYK...",
    "....KYBBBBYK....",
    ".....KYBBYK.....",
    "......KYYK......",
    ".......KK.......",
    "................"
)

$Items["potion_red"] = @(
    "................",
    "......KKKK......",
    ".....KBBBBK.....",
    "......KCCK......",
    "......KCCK......",
    ".....KCCCCK.....",
    "....KCRRRRCK....",
    "...KCRWWRRRCK...",
    "...KCRWRRRRrK...",
    "...KCRRRRRrrK...",
    "...KCRRRRRrrK...",
    "...KCRRRRrrrK...",
    "....KrrrrrrK....",
    ".....KKKKKK.....",
    "................",
    "................"
)

$Items["potion_blue"] = @(
    "................",
    "......KKKK......",
    ".....KBBBBK.....",
    "......KCCK......",
    "......KCCK......",
    ".....KCCCCK.....",
    "....KCUUUUCK....",
    "...KCUWWUUUCK...",
    "...KCUWUUUUuK...",
    "...KCUUUUUuuK...",
    "...KCUUUUUuuK...",
    "...KCUUUUuuuK...",
    "....KuuuuuuK....",
    ".....KKKKKK.....",
    "................",
    "................"
)

$Items["key_dungeon"] = @(
    "................",
    ".....KKKKKK.....",
    "....KYYYYYYK....",
    "...KYYKKKKYYK...",
    "...KYK....KYK...",
    "...KYYKKKKYYK...",
    "....KYYYYYYK....",
    "......KYYK......",
    "......KYOK......",
    "......KYOK......",
    "......KYYKKK....",
    "......KYOKYK....",
    "......KYYKKK....",
    "......KYOK......",
    ".......KK.......",
    "................"
)

$Items["bomb"] = @(
    "..........KK....",
    ".........KFFK...",
    "........KYYK....",
    ".......KCK......",
    ".....KKKKKK.....",
    "....KccccccK....",
    "...KcSScccccK...",
    "..KcSWcccccccK..",
    "..KccccccccKKK..",
    "..KccccccccKKK..",
    "..KccccccccKKK..",
    "...KccccccKKK...",
    "....KccccKKK....",
    ".....KKKKKK.....",
    "................",
    "................"
)

$Items["scroll_map"] = @(
    "................",
    "...KKKKKKKKKK...",
    "..KYYYYYYYYYYK..",
    "..KYddddddddYK..",
    "...KKddddddKK...",
    "....KddRRddK....",
    "....KddRRddK....",
    "....KddddddK....",
    "....KdbbbbdK....",
    "....KddddddK....",
    "....KddbbddK....",
    "...KKddddddKK...",
    "..KYddddddddYK..",
    "..KYYYYYYYYYYK..",
    "...KKKKKKKKKK...",
    "................"
)

# ==============================================================================
# Save all sheets + individual PNGs
# ==============================================================================
$manifest = [ordered]@{
    project = "MythOfCelda"
    tileSize = 16
    style = "16x16 Medieval Fantasy Pixel Art"
    palette = $PaletteHex
    sheets = [ordered]@{}
}

$manifest.sheets["overworld"] = [ordered]@{
    file = "assets/tilesets/overworld.png"
    columns = 4
    tiles = Save-SpriteSheet -SheetPath (Join-Path $TilesetsDir "overworld.png") -IndividualOutDir (Join-Path $IndividualDir "overworld") -Tiles $Overworld -Columns 4
}

$manifest.sheets["dungeon"] = [ordered]@{
    file = "assets/tilesets/dungeon.png"
    columns = 4
    tiles = Save-SpriteSheet -SheetPath (Join-Path $TilesetsDir "dungeon.png") -IndividualOutDir (Join-Path $IndividualDir "dungeon") -Tiles $Dungeon -Columns 4
}

$manifest.sheets["hero"] = [ordered]@{
    file = "assets/sprites/hero.png"
    columns = 4
    tiles = Save-SpriteSheet -SheetPath (Join-Path $SpritesDir "hero.png") -IndividualOutDir (Join-Path $IndividualDir "hero") -Tiles $Hero -Columns 4
}

$manifest.sheets["enemies"] = [ordered]@{
    file = "assets/sprites/enemies.png"
    columns = 4
    tiles = Save-SpriteSheet -SheetPath (Join-Path $SpritesDir "enemies.png") -IndividualOutDir (Join-Path $IndividualDir "enemies") -Tiles $Enemies -Columns 4
}

$manifest.sheets["items_ui"] = [ordered]@{
    file = "assets/sprites/items_ui.png"
    columns = 4
    tiles = Save-SpriteSheet -SheetPath (Join-Path $SpritesDir "items_ui.png") -IndividualOutDir (Join-Path $IndividualDir "items") -Tiles $Items -Columns 4
}

# ==============================================================================
# Generate 4x Nearest-Neighbor Visual Preview Sheet (for easy inspection)
# ==============================================================================
$scale = 4
$pad = 16
$sheetFiles = @(
    @{ Label = "OVERWORLD"; Path = (Join-Path $TilesetsDir "overworld.png") },
    @{ Label = "DUNGEON";   Path = (Join-Path $TilesetsDir "dungeon.png") },
    @{ Label = "HERO";      Path = (Join-Path $SpritesDir "hero.png") },
    @{ Label = "ENEMIES";   Path = (Join-Path $SpritesDir "enemies.png") },
    @{ Label = "ITEMS/UI";  Path = (Join-Path $SpritesDir "items_ui.png") }
)

$loaded = @()
$totalW = $pad
$maxH = 0
foreach ($sf in $sheetFiles) {
    $img = [System.Drawing.Bitmap]::FromFile($sf.Path)
    $w = $img.Width * $scale
    $h = $img.Height * $scale
    $loaded += @{ Label = $sf.Label; Img = $img; W = $w; H = $h }
    $totalW += $w + $pad
    if ($h -gt $maxH) { $maxH = $h }
}

$previewH = $maxH + $pad * 2 + 28
$preview = New-Object System.Drawing.Bitmap($totalW, $previewH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($preview)
$g.Clear([System.Drawing.ColorTranslator]::FromHtml("#1B1924"))
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half

$font = New-Object System.Drawing.Font("Consolas", 11, [System.Drawing.FontStyle]::Bold)
$brush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#F4F1DE"))
$bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml("#282536"))

$curX = $pad
foreach ($item in $loaded) {
    $g.DrawString($item.Label, $font, $brush, $curX, $pad)
    $rectY = $pad + 24
    $g.FillRectangle($bgBrush, $curX - 4, $rectY - 4, $item.W + 8, $item.H + 8)
    $g.DrawImage($item.Img, $curX, $rectY, $item.W, $item.H)
    $curX += $item.W + $pad
    $item.Img.Dispose()
}

$font.Dispose()
$brush.Dispose()
$bgBrush.Dispose()
$g.Dispose()

$previewPath = Join-Path $AssetsDir "preview_sheet_4x.png"
$preview.Save($previewPath, [System.Drawing.Imaging.ImageFormat]::Png)
$preview.Dispose()

# Save manifest.json
$manifestJson = $manifest | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText((Join-Path $AssetsDir "manifest.json"), $manifestJson, [System.Text.Encoding]::UTF8)

Write-Output "Successfully generated all 16x16 pixel art sheets, individual tiles, manifest.json, and preview_sheet_4x.png!"
