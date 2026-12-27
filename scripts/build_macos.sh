#!/usr/bin/env bash
# Build the arm64 macOS app bundle, optionally wrapped in a drag-to-Applications DMG.
set -euo pipefail
cd "$(dirname "$0")/.."

APP_NAME="Bookmark"
# Same check as the Windows installer: the page and backend versions must agree.
VERSION="$(python3.11 - <<'PY'
import sys
from pathlib import Path

sys.path.insert(0, "scripts")
from build_installer import app_version

try:
    print(app_version(Path(".")))
except ValueError as error:
    raise SystemExit(error)
PY
)"
BUILD_DIR="build_macos"
DIST_DIR="dist"
VENV="$BUILD_DIR/.venv"
APP="$DIST_DIR/$APP_NAME.app"
RESOURCE_STAGE="$BUILD_DIR/resources"

if [ "$(uname -m)" != "arm64" ]; then
    echo "Official macOS builds must run on an Apple Silicon (arm64) host."
    exit 1
fi

if ! command -v python3.11 >/dev/null 2>&1; then
    echo "Need Python 3.11 to build the macOS release."
    exit 1
fi

if [ ! -x "$VENV/bin/python" ]; then
    python3.11 -m venv "$VENV"
fi

"$VENV/bin/python" -m pip install --upgrade pip >/dev/null
"$VENV/bin/python" -m pip install 'PyInstaller>=6.0' >/dev/null
"$VENV/bin/python" -m pip install --upgrade certifi >/dev/null
CA_BUNDLE="$("$VENV/bin/python" -m certifi)"

rm -rf "$RESOURCE_STAGE"
# Include the same required page assets as the Windows installer even before
# they enter the Git index. Do not sweep untracked files such as web/data.js.
{
    git ls-files
    python3.11 -c 'import sys; sys.path.insert(0, "scripts")
from build_installer import REQUIRED
for name in REQUIRED:
    if name.startswith("web/"):
        print(name)'
} | LC_ALL=C sort -u > "$BUILD_DIR/resource-files.txt"
while IFS= read -r path; do
    case "$path" in
        web/*|assets/*|data/bookmarks.example.html)
            mkdir -p "$RESOURCE_STAGE/$(dirname "$path")"
            cp -p "$path" "$RESOURCE_STAGE/$path"
            ;;
    esac
done < "$BUILD_DIR/resource-files.txt"

rm -rf "$APP"
"$VENV/bin/python" -m PyInstaller \
    --noconfirm \
    --clean \
    --windowed \
    --name "$APP_NAME" \
    --icon "$PWD/launchers/macos/Bookmark.app/Contents/Resources/AppIcon.icns" \
    --osx-bundle-identifier local.bookmark.homepage \
    --target-architecture arm64 \
    --add-data "$CA_BUNDLE:certs" \
    --add-data "$PWD/$RESOURCE_STAGE/web:bookmark/web" \
    --add-data "$PWD/$RESOURCE_STAGE/assets:bookmark/assets" \
    --add-data "$PWD/$RESOURCE_STAGE/data/bookmarks.example.html:bookmark/data" \
    --paths scripts \
    --distpath "$DIST_DIR" \
    --specpath "$BUILD_DIR/pyinstaller" \
    --workpath "$BUILD_DIR/pyinstaller" \
    scripts/macos_app.py

test ! -e "$APP/Contents/Resources/bookmark/web/data.js"
test ! -e "$APP/Contents/Resources/bookmark/data/bookmarks.html"
test -s "$APP/Contents/Resources/certs/cacert.pem"
plutil -replace CFBundleDisplayName -string "书签" "$APP/Contents/Info.plist"
plutil -replace CFBundleShortVersionString -string "$VERSION" "$APP/Contents/Info.plist"
plutil -replace CFBundleVersion -string "$VERSION" "$APP/Contents/Info.plist"
plutil -replace LSUIElement -bool true "$APP/Contents/Info.plist"
PLUGIN="$APP/Contents/PlugIns/Bookmark.docktileplugin"
mkdir -p "$PLUGIN/Contents/MacOS" "$PLUGIN/Contents/Resources"
# The default theme already ships as AppIcon.icns. Keep other Retina resources
# inside the plug-in, out of the HTTP service and its per-user resource copy.
for file in "$RESOURCE_STAGE"/assets/icons/icon-*.ico; do
    skin="${file##*/icon-}"
    skin="${skin%.ico}"
    if [ "$skin" != "aurora" ]; then
        cp "launchers/macos/DockIcons/$skin.icns" "$PLUGIN/Contents/Resources/"
    fi
done
cp launchers/macos/BookmarkDockTile.plist "$PLUGIN/Contents/Info.plist"
xcrun clang -arch arm64 -mmacosx-version-min=11.0 -fobjc-arc -bundle -framework AppKit \
    launchers/macos/BookmarkDockTile.m -o "$PLUGIN/Contents/MacOS/BookmarkDockTile"
plutil -replace NSDockTilePlugIn -string "Bookmark.docktileplugin" "$APP/Contents/Info.plist"
codesign --force --sign - "$PLUGIN"
codesign --force --deep --sign - "$APP"
codesign --verify --deep --strict "$APP"

if [ "${1:-}" = "--dmg" ]; then
    STAGE="$BUILD_DIR/dmg"
    DMG="$DIST_DIR/${APP_NAME}_v${VERSION}_macos_arm64.dmg"
    rm -rf "$STAGE"
    mkdir -p "$STAGE"
    ditto "$APP" "$STAGE/$APP_NAME.app"
    ln -s /Applications "$STAGE/Applications"
    rm -f "$DMG"
    hdiutil create -volname "书签" -srcfolder "$STAGE" -ov -format UDZO "$DMG" >/dev/null
    hdiutil verify "$DMG" >/dev/null
    # Record the bare file name, as the Windows installer does, so the checksum
    # verifies wherever the user saved the DMG.
    (cd "$DIST_DIR" && shasum -a 256 "$(basename "$DMG")" > "$(basename "$DMG").sha256")
    echo "DMG: $DMG"
fi

echo "App: $APP"
