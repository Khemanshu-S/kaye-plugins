# Better Manga Reader

> [!WARNING]
> **Deprecated:** This plugin no longer works with the new Caye release and is no longer actively maintained. Most of its features are now included in Caye by default.

A Caye plugin that enhances the built-in manga reader with better controls, customization, and chapter navigation.

![Better Manga Reader — Reading tab](screenshots/example-1.png)

## Features

- **Tabbed reader settings**: Organizes reader options into Reading, General, and Filters tabs, with a global defaults page under plugin settings.
- **Zoom controls**: Stepper, direct input, drag scrubbing, scroll wheel, and keyboard zoom support.
- **Chapter picker**: Browse, search, and jump between chapters right from the reader bar, with read progress and a sort order toggle.
- **Border cropping**: Automatically trims white or black page margins in single-page and spread views (disabled in continuous/webtoon mode).
- **Split wide pages**: Splits wide/double-page images into two halves when reading one page at a time.
- **Pan before turning page**: Steps through zoomed or overflowing pages column-first before turning the page, with an option to invert pan direction.
- **Zoom start position**: Sets the starting horizontal position (Auto, Left, Right, or Center) when opening a horizontally overflowing page.
- **Reading & layout options**: Background colors, page transitions, customizable tap zones, double-page inversion, page shadow toggle, page number toggle, wake lock, and auto-scroll.
- **Page actions**: Copy, save, and set the current page as the title cover.
- **Filters & profiles**: Brightness, color tint, grayscale, and invert controls with reusable saved profiles.

## Screenshots

| General tab | Chapter picker |
| --- | --- |
| ![](screenshots/example-4.png) | ![](screenshots/example-6.png) |

| Filters — Warm tint | Filters — Blue tint & brightness |
| --- | --- |
| ![](screenshots/example-2.png) | ![](screenshots/example-3.png) |

### Spread mode with border cropping

![](screenshots/example-5.png)

## Installation

### Repository (recommended)

1. In Caye, open **Plugins → Repositories → Add repository**.
2. Enter `Khemanshu-S/kaye-plugins` in the address field and click **Add**.
3. Open **Browse** and install **Better Manga Reader**.

### Manual

1. Download `better-manga-reader-1.0.2.caye.zip` (or pack it yourself).
2. In Caye, open **Plugins → Add plugin** and select the `.caye.zip` archive.
3. Approve the plugin permissions when prompted.

## Settings

Open **Plugins → Better Manga Reader → Settings** to change your default reader settings. Changes made inside the reader apply to that title only; use the "Use defaults for this title" button in the General tab to reset a title back to your defaults.

## Permissions

- `api.read` — Read title info and your keybinding preferences.
- `api.library` — Load chapter lists and update title covers.
- `api.playback` — Read the current session and switch chapters.

## Known Limitations

- Set as cover requires admin permissions. All other features work for regular users.
- Caye's "Only for this title" toggle in the reader popover is hidden while this plugin is enabled.
- Border cropping is disabled in continuous/webtoon mode and requires CORS-accessible images.
- Keep screen on depends on browser support.

## License

MIT — see [LICENSE](LICENSE).
