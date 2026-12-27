# Deploying Lahza

Use wrangler (already in node_modules). Do NOT hand-roll the Pages direct-upload API:
that produced a deployment where every request returned 500 (worker bundle not compiled).

    export CLOUDFLARE_API_TOKEN=$(cat /home/sandbox/.vault/cloudflare-api-token-677521/password)
    export CLOUDFLARE_ACCOUNT_ID=1deda2e28b5b877db23da901316967cb
    node build.mjs
    npx wrangler pages deploy dist --project-name lahza --branch main --commit-dirty=true

Rollback of a bad deployment:
    curl -s -X POST "https://api.cloudflare.com/client/v4/accounts/$ACC/pages/projects/lahza/deployments/<id>/rollback" -H "Authorization: Bearer $TOK"

GitHub push: node push.mjs (may hit a secondary rate limit; wait a few minutes and retry).

## APK signing (never skip)

Release builds need the Plus key, or Android refuses the update:

    export JAVA_HOME=/workspace/jdk17 ANDROID_HOME=/workspace/sdk ANDROID_SDK_ROOT=/workspace/sdk
    export PLUS_KEYSTORE=/workspace/keys/plus-release.jks
    export PLUS_STORE_PASS="$(cat /workspace/keys/ks-pass)" PLUS_KEY_ALIAS=plus
    cd android && /workspace/gradle-7.6/bin/gradle clean assembleRelease --offline

Always read the signer back before shipping:

    /workspace/sdk/build-tools/33.0.2/apksigner verify --print-certs app/build/outputs/apk/release/app-release.apk | grep SHA-256

Expected: 42782c418c9179048a5c0d963250955e0214c8d76b05f9ef505c6098ffd67e2b (CN=Plus).
build.gradle throws if PLUS_KEYSTORE is missing, so a debug-signed release cannot happen again.
