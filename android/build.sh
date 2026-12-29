#!/bin/bash
# Builds download/Himrekha.apk from ../game. Needs Ubuntu 24.04 or Debian and:
#   sudo apt install openjdk-21-jdk-headless aapt apksigner zipalign dalvik-exchange libandroid-23-java
# VC and VN set the version: raise VC by one for every release.
set -euo pipefail; cd "$(dirname "$0")"
VC=${VC:-2}; VN=${VN:-1.0.1}; OUT=${OUT:-../download/Himrekha.apk}; J=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
for t in javac aapt apksigner zipalign dalvik-exchange openssl; do command -v $t >/dev/null || { echo "Missing: $t. See the top of this file."; exit 1; }; done
[ -f "$J" ] || { echo "Missing: $J (package libandroid-23-java)"; exit 1; }
rm -rf build; mkdir -p build/assets/www build/cls key "$(dirname "$OUT")"
cp -r ../game/. build/assets/www/; for f in ../licenses/*; do printf '\n===== %s =====\n' "$(basename "$f")"; cat "$f"; done > build/assets/www/licenses.txt

javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 -bootclasspath "$J" -d build/cls $(find src stub -name '*.java')
rm -rf build/cls/android # stubs are only for the compiler
dalvik-exchange --dex --min-sdk-version=24 --output=build/classes.dex build/cls
aapt package -f -M AndroidManifest.xml -S res -A build/assets -I "$J" -F build/raw.apk --version-code "$VC" --version-name "$VN" -0 png -0 jpg -0 mp3 -0 woff2
(cd build && aapt add raw.apk classes.dex >/dev/null); zipalign -f -p 4 build/raw.apk build/aligned.apk

# key/signing.pem holds the private key and certificate. Keep it safe and never commit it: phones accept an update only when it is signed with the same key.
if [ ! -f key/signing.pem ]; then echo "No key/signing.pem yet, making a new one"; (umask 077; openssl req -x509 -newkey rsa:3072 -sha256 -days 12000 -nodes -subj "/CN=Himrekha" -keyout build/k.pem -out build/c.pem 2>/dev/null; cat build/k.pem build/c.pem > key/signing.pem); fi
openssl pkcs8 -topk8 -nocrypt -in key/signing.pem -outform DER -out build/key.pk8; openssl x509 -in key/signing.pem -out build/cert.pem
apksigner sign --key build/key.pk8 --cert build/cert.pem --min-sdk-version 24 --out "$OUT" build/aligned.apk
apksigner verify "$OUT"; rm -rf build "$OUT.idsig"; ls -la "$OUT"
