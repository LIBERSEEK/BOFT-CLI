# Application icons

`codexhost.png` is the 1024px BOFT CLI application icon used by macOS packaging.
The artwork is centered with its longest visible dimension at 896px, leaving
64px of transparent padding on that axis. Windows
launchers, the desktop shell, and the Inno Setup installer use `codexhost.ico`,
mirrored to `apps/desktop-shell/src-tauri/icons/icon.ico`, with 16, 24, 32, 48,
64, 128, and 256 pixel frames. The uninstall listing uses `codexhost-start.exe`.

Run `node scripts/release/generate-brand-icons.mjs` on macOS after editing
`codexhost.png` to regenerate the Windows ICO frames used by both native targets.
The generator resizes the BOFT PNG and does not replace it with the separate
Renderer reference SVG artwork.
