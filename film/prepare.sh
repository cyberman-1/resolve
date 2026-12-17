#!/bin/sh
set -eu
test "$(git branch --show-current)" = v3-art-direction
test "$(docker inspect -f '{{index .Config.Labels "resolve.film"}} {{.State.Health.Status}} {{len .Mounts}}' resolve-film5-resolve-1 | cut -d' ' -f1-2)" = 'line03 healthy'
test "$(docker port resolve-film5-resolve-1 8000/tcp)" = 127.0.0.1:8765
mkdir -p out/line03/fonts
cp frontend/assets/fonts/*.woff2 out/line03/fonts/
cp frontend/assets/img/grain.png out/line03/
NODE_PATH="$PWD/verification/tools/node_modules" node film/capture.cjs "$@"
