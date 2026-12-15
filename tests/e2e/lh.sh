set -eu
d=review/$1
mkdir -p "$d"
export CHROME_PATH=${CHROME_PATH:-$(node -p 'require("playwright").chromium.executablePath()')}
echo "$CHROME_PATH"
for page in site app; do
url=http://127.0.0.1:8712/
if [ "$page" = app ]; then url=${url}app;fi
lighthouse "$url" --quiet --chrome-flags="--headless --disable-gpu" --only-categories=performance,accessibility,best-practices,seo --output=json --output-path="$d/$page.json"
node -e 'const j=require("./"+process.argv[1]); console.log(j.finalDisplayedUrl,Object.values(j.categories).map(x=>x.score),["largest-contentful-paint","cumulative-layout-shift"].map(k=>j.audits[k].numericValue),Object.values(j.audits).filter(x=>x.score===0).map(x=>x.id))' "$d/$page.json"
done
