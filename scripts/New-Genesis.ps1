[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("PoW", "PoA")]
    [string]$Consensus,

    [Parameter(Mandatory = $true)]
    [string[]]$Addresses,

    [string]$OutputPath = (Join-Path (Get-Location) ("genesis-" + $Consensus.ToLowerInvariant() + ".json"))
)

$ErrorActionPreference = "Stop"

if ($Addresses.Count -ne 3) {
    throw "Provide exactly three Ethereum addresses (University, Ministry, Verifier)."
}

$normalizedAddresses = @()
foreach ($address in $Addresses) {
    if ($address -notmatch '^0x[0-9a-fA-F]{40}$') {
        throw "Invalid Ethereum address: $address"
    }

    $normalizedAddresses += $address.ToLowerInvariant()
}

if (@($normalizedAddresses | Select-Object -Unique).Count -ne 3) {
    throw "The three addresses must be distinct."
}
$normalizedAddresses = @($normalizedAddresses | Sort-Object)

$config = [ordered]@{
    chainId = 42
    homesteadBlock = 0
    eip150Block = 0
    eip155Block = 0
    eip158Block = 0
    byzantiumBlock = 0
    constantinopleBlock = 0
    petersburgBlock = 0
    istanbulBlock = 0
    berlinBlock = 0
    londonBlock = 0
}

$alloc = [ordered]@{}
foreach ($address in $normalizedAddresses) {
    $alloc[$address] = @{ balance = "0x3635c9adc5dea00000" }
}

if ($Consensus -eq "PoA") {
    $signerData = ($normalizedAddresses | ForEach-Object { $_.Substring(2) }) -join ""
    $extraData = "0x" + ("0" * 64) + $signerData + ("0" * 130)
    $config.clique = [ordered]@{
        period = 5
        epoch = 30000
    }
    $difficulty = "0x1"
    $nonce = "0x0000000000000000"
}
else {
    $extraData = "0x"
    $config.ethash = [ordered]@{}
    $difficulty = "0x20000"
    $nonce = "0x0000000000000042"
}

$genesis = [ordered]@{
    config = $config
    nonce = $nonce
    timestamp = "0x0"
    extraData = $extraData
    gasLimit = "0x47b760"
    difficulty = $difficulty
    mixHash = "0x0000000000000000000000000000000000000000000000000000000000000000"
    coinbase = "0x0000000000000000000000000000000000000000"
    alloc = $alloc
}

$fullPath = [System.IO.Path]::GetFullPath($OutputPath)
$json = $genesis | ConvertTo-Json -Depth 8
$encoding = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($fullPath, $json, $encoding)

Write-Output "Genesis $Consensus created: $fullPath"
if ($Consensus -eq "PoA") {
    Write-Output "The three supplied addresses are the Clique signers."
}
