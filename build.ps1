Push-Location "$PSScriptRoot/core"
try {
    $sdk="$PSScriptRoot/../blood-flight/sdk"
    if(Test-Path "$sdk/cc.exe"){
        $env:BLOOD_CC="$sdk/cc.exe"
        $env:BLOOD_WASM_LD="$env:USERPROFILE\.rustup\toolchains\stable-x86_64-pc-windows-msvc\lib\rustlib\x86_64-pc-windows-msvc\bin\gcc-ld\wasm-ld.exe"
        $blood="$sdk/bin/blood.exe"
    } else { $blood="blood" }
    & $blood test --engine vm
    if($LASTEXITCODE){throw "Tests failed"}
    & $blood build driftbell --target wasm32-unknown-unknown --emit cdylib -o ../public/game.wasm
    if($LASTEXITCODE){throw "Build failed"}
} finally { Pop-Location }
