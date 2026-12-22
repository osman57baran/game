#!/bin/bash
# APK derler. BT=build-tools klasörü, AJ=android.jar, KS=imza anahtarı (yoksa üretilir), çıktı: $1
set -euo pipefail
cd "$(dirname "$0")/.."; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
: "${BT:?}" "${AJ:?}" "${KS:?}"; W=$T/assets/www; mkdir -p "$W" "$T/c" "$T/d"
cp -r index.html style.css js lib assets "$W/"; [ -f "${FONTCSS:-}" ] && cp -r "$(dirname "$FONTCSS")" "$W/font" && sed -i 's#https://fonts.googleapis.com/css2[^"]*#font/font.css#' "$W/index.html"
"$BT/aapt2" compile --dir android/res -o "$T/r.zip"
"$BT/aapt2" link -o "$T/a.apk" -I "$AJ" --manifest android/AndroidManifest.xml -A "$T/assets" "$T/r.zip"
javac -parameters -nowarn -source 8 -target 8 -cp "$AJ" -d "$T/c" android/src/com/apexada/game/*.java
"$BT/d8" --release --min-api 26 --lib "$AJ" --output "$T/d" $(find "$T/c" -name '*.class')
(cd "$T/d" && zip -q "$T/a.apk" classes.dex); "$BT/zipalign" -f 4 "$T/a.apk" "$T/z.apk"
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass apexada -keypass apexada -alias a -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Apex Ada"
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:apexada --out "$1" "$T/z.apk"; "$BT/apksigner" verify --print-certs "$1" | head -1; ls -la "$1"
