#!/usr/bin/env bash
# Writes Casks/webber.rb, the Homebrew cask for the macOS app.
#   scripts/update-cask.sh <version> <sha256 of arm64 dmg> <sha256 of x64 dmg>
set -euo pipefail
version="$1" arm="$2" intel="$3"
for s in "$arm" "$intel"; do [[ "$s" =~ ^[0-9a-f]{64}$ ]] || { echo "bad sha256: $s" >&2; exit 1; }; done

cd "$(dirname "$0")/.."
mkdir -p Casks
cat > Casks/webber.rb <<CASK
cask "webber" do
  arch arm: "arm64", intel: "x64"

  version "${version}"
  sha256 arm:   "${arm}",
         intel: "${intel}"

  url "https://github.com/gosanikanov-spec/webber-browser/releases/download/v#{version}/Webber-#{version}-mac-#{arch}.dmg"
  name "Webber"
  desc "Clean Chromium-based browser with Omarchy theming and a Claude connector"
  homepage "https://github.com/gosanikanov-spec/webber-browser"

  livecheck do
    url :url
    strategy :github_latest
  end

  depends_on macos: :monterey

  app "Webber.app"

  # Webber isn't notarized by Apple yet, so macOS would refuse to open it.
  # Homebrew verified the download's checksum above; clear the quarantine flag.
  postflight_steps do
    run "/usr/bin/xattr",
        args:           ["-dr", "com.apple.quarantine", "{{appdir}}/Webber.app"],
        writable_paths: ["Webber.app"],
        writable_base:  :appdir
  end

  zap trash: [
    "~/Library/Application Support/Webber",
    "~/Library/Caches/Webber",
    "~/Library/Logs/Webber",
    "~/Library/Preferences/app.webber.browser.plist",
    "~/Library/Saved Application State/app.webber.browser.savedState",
  ]
end
CASK
echo "Casks/webber.rb -> ${version}"
