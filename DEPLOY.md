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
