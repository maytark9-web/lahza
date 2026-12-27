#!/bin/bash
# Sign any APK with the Plus release key, then prove the signer.
# usage: ./sign-plus.sh /path/to/unsigned.apk  -> writes <name>-plus.apk next to it
set -euo pipefail
IN="${1:?usage: sign-plus.sh unsigned.apk}"
OUT="${IN%.apk}-plus.apk"
BT=/workspace/sdk/build-tools/33.0.2
JAVA_HOME=/workspace/jdk17
PASS="$(cat /workspace/keys/ks-pass)"
"$BT/zipalign" -p -f 4 "$IN" "${IN%.apk}-aligned.apk"
"$BT/apksigner" sign \
  --ks /workspace/keys/plus-release.jks \
  --ks-key-alias plus \
  --ks-pass "pass:$PASS" \
  --key-pass "pass:$PASS" \
  --out "$OUT" "${IN%.apk}-aligned.apk"
rm -f "${IN%.apk}-aligned.apk"
echo "signed: $OUT"
"$BT/apksigner" verify --print-certs "$OUT" | grep -E "SHA-256|DN"
