# Brand assets

Only Codex and codexhost artwork is bundled into the Renderer. External Harness
artwork belongs to `packages/adapters/<id>/assets/`, is declared in each plugin's
manifest, and reaches the Renderer as a validated data URL in the Host directory.
The Renderer uses an image element, never inline plugin SVG.

`codex-logo.png` is the Codex X mark source; `codex-logo-transparent.png` removes
its white background, and `codex-logo-bright.png` uses the official bright blue.
`codex-agent.png` is the Codex App GA mark distributed with OpenAI's official
`openai.chatgpt` VS Code extension.

## Current CodexHost UI mark

The Desktop navigation rail uses `createRendererSettingsBrandGlyph` in
`settings/icons.ts`: the upright open C ring and centered solid rounded square
from `history/codexhost-rail-v1.svg`, without a plate. The original path, square
geometry and `12.8 12.2 40 40` viewBox are preserved; the ring stroke is 3.2 units
(1.6px at 20px, 1.76px at the rail's existing 22px size). Both shapes use
`currentColor`, following the native button's normal, hover and selected colors.
Native rail hover/selection backgrounds, update badges and accessibility are
unchanged. Web retains its colored otter variant; Harness identity artwork is unchanged.

The settings and standalone console headers share `renderer-brand-mark.ts`
and its stylesheet, using the BOFT artwork in `codexhost-brand-icon.png`.
The settings header uses a 32px mark; the console uses a 28px mark. Both preserve
the transparent artwork without a theme-dependent plate or scaling.

`codexhost-otter.ts` retains the original option 05 otter silhouette.
Viewable otter SVG exports:

- [`codexhost-otter-light.svg`](codexhost-otter-light.svg): light-theme monochrome silhouette.
- [`codexhost-otter-dark.svg`](codexhost-otter-dark.svg): dark-theme two-tone silhouette.
- [`codexhost-otter-color.svg`](codexhost-otter-color.svg): retained upstream colored mark.
- [Web colored mark](../../../../apps/web-ui/packages/client/ui-brand-official/src/assets/codexhost-otter.svg): deep blue body and green module, without a surrounding plate.

The otter exports stay in sync with `codexhost-otter.ts`; focused icon tests
check their geometry and palettes. Rail tests check the CH geometry against the
historical reference.

## Historical CH marks (v1)

- `history/codexhost-rail-v1.svg`: the previous open C ring and center square,
  preserved with the rail's original geometry and stroke. The current rail reuses
  its geometry with a lighter stroke; this reference file remains unchanged.
- `codexhost-app-icon.svg`: the previous plated CH application mark, retained at
  its existing path as upstream reference artwork. Native BOFT PNG and ICO assets
  are maintained independently; see the
  [application icon instructions](../../../../crates/launcher/assets/README.md).

## External artwork provenance

- Pi: official `https://pi.dev/logo-auto.svg`. The original Renderer paths, viewBox
  and `currentColor` SVG rendering are preserved in the plugin Manifest; the original
  standalone image resource is unchanged. No light plate is added.
- Claude Code: Anthropic's official `anthropic.claude-code` VS Code extension.
- DeepSeek Harness: official web favicon / `FishLogo.tsx`, blue `#4D6BFE`.
- OMP: Oh My Pi `packages/collab-web/public/favicon.svg`.
- OpenCode: official two-tone geometric `O` mark (`currentColor` outer frame with `#8A8888` inner block in manifest `iconStyle.vector`; standalone `icon.svg` keeps the dark tile with a subtle light border for bare `<img>` consumers).
- Grok: first-party `grok.com` slash-circle glyph (`currentColor` in manifest `iconStyle.vector`; standalone `icon.svg` keeps the dark tile with a subtle light border for bare `<img>` consumers).
- Kiro: official `https://kiro.dev/icon.svg`.
- CodeBuddy and WorkBuddy: captured first-party `10001.svg` assets; original
  backgrounds, marks and clipping are preserved with unified optical-sizing `viewBox` framing.
- Cursor: official `https://cursor.com/favicon.svg` 3D cube (`currentColor` in manifest `iconStyle.vector`; standalone `icon.svg` keeps the dark tile with its light border for bare `<img>` consumers).
- Qoder / Qoder CN: official Q glyph (`currentColor` in manifest `iconStyle.vector`; standalone `icon.svg` keeps the light-gray tile for bare `<img>` consumers).
- Kimi Code: official `K` (`currentColor`) with `#1783FF` accent dot in manifest `iconStyle.vector`; standalone `icon.svg` keeps the dark tile with a subtle light border for bare `<img>` consumers.
- Hermes: the original cropped/resized website favicon, unchanged; its existing light plate,
  padding and rounded corners are declared by the plugin rather than baked into the artwork.
- ZCode: upstream codex-host integration snapshot `b66013bb`.

Product names and marks remain trademarks of their respective owners.
