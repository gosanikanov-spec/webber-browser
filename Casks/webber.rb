cask "webber" do
  arch arm: "arm64", intel: "x64"

  version "0.1.0"
  sha256 arm:   "9dcff4c02c63b492213d01578975dcfe81bb1fa6bd8feab93bdfabe7db10ef44",
         intel: "e877a2904b6ca3f5f168d342e47f4fefbfc088e869e7f50eb9cf05e8b4ecfbe1"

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
