#!/usr/bin/env bash
# Scaffold a Remotion project for a restyle job, with local fonts and an offline browser.
# Usage: bash setup_remotion.sh PROJECT_DIR
set -euo pipefail
DIR=${1:?project dir}
PARENT=$(dirname "$DIR"); NAME=$(basename "$DIR")
mkdir -p "$PARENT"
cd "$PARENT"
[ -d "$NAME" ] || npx --yes create-video@latest --yes --blank --no-tailwind "$NAME"
cd "$NAME"
npm i
VER=$(node -p "require('remotion/package.json').version")
npm i "@remotion/fonts@$VER" @fontsource/inter @fontsource/poppins
mkdir -p public/fonts
for w in 400 500 600 700; do cp node_modules/@fontsource/inter/files/inter-latin-$w-normal.woff2 public/fonts/; done
for w in 300 600 700; do cp node_modules/@fontsource/poppins/files/poppins-latin-$w-normal.woff2 public/fonts/; done
# Remotion downloads its own Chrome from remotion.media; sandboxes often block that host.
for b in /opt/pw-browsers/chromium_headless_shell /opt/pw-browsers/chromium; do
  if [ -e "$b" ] && ! grep -q setBrowserExecutable remotion.config.ts; then
    echo "Config.setBrowserExecutable(\"$b\");" >> remotion.config.ts; break
  fi
done
echo "Remotion $VER ready in $(pwd)"
