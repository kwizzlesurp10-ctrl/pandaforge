# Firebase Studio (Project IDX) workspace — https://firebase.google.com/docs/studio/customize-workspace
{ pkgs, ... }: {
  channel = "stable-24.05";
  packages = [
    pkgs.nodejs_20
    pkgs.python3
    pkgs.ffmpeg
    pkgs.chromium
    pkgs.firebase-tools
  ];
  env = {
    PANDAFORGE_MODE = "launch";
    PANDAFORGE_HEADLESS = "true";
    # use Nix Chromium instead of Playwright's download (Playwright's bundled browser lacks Nix system libs)
    PANDAFORGE_CHROME_PATH = "${pkgs.chromium}/bin/chromium";
    PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";
  };
  idx = {
    extensions = [ "dbaeumer.vscode-eslint" "esbenp.prettier-vscode" ];
    workspace = {
      onCreate = {
        install = "npm install && npm run build";
        default.openFiles = [ "README.md" ];
      };
      onStart = {
        bridge = "npm run start -w bridge";
      };
    };
    previews = {
      enable = true;
      previews = {
        web = {
          command = [ "npm" "run" "dev" "-w" "dashboard" "--" "--port" "$PORT" "--hostname" "0.0.0.0" ];
          manager = "web";
          env = { PANDAFORGE_BRIDGE_URL = "http://localhost:8787"; };
        };
      };
    };
  };
}
