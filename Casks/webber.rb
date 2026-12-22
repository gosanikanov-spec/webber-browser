cask "webber" do
  arch arm: "arm64", intel: "x64"

  version "0.2.0"
  sha256 arm:   "5b525c253713d49c2d29fa2ee61ce010ec70d8b4065ee4f20fd28cf5731afad2",
         intel: "e274ac61a4d322b6d98010aa6749b8b7016954cbf91857df08e081808084ed63"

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
