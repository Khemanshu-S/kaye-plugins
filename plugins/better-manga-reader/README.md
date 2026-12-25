# Better Manga Reader

A Caye plugin that enhances the built-in manga reader with better controls, customization, and chapter navigation.

![Better Manga Reader — Reading tab](screenshots/example-1.png)

## Features

- **Tabbed reader settings**: Organizes reader options into Reading, General, and Filters tabs, with a global defaults page under plugin settings.
- **Zoom controls**: Stepper, direct input, drag scrubbing, scroll wheel, and keyboard zoom support.
- **Chapter picker**: Browse, search, and jump between chapters right from the reader bar, with read progress and a sort order toggle.
- **Reading & layout options**: Background colors, page transitions, customizable tap zones, border cropping, double-page inversion, page number toggle, wake lock, and auto-scroll.
- **Page actions**: Copy, save, and set the current page as the title cover.
- **Filters & profiles**: Brightness, color tint, grayscale, and invert controls with reusable saved profiles.
- **Auto-Webtoon detection**: Automatically switches tall vertical strip chapters to continuous scroll.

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

1. Download `better-manga-reader-1.0.0.caye.zip` (or pack it yourself).
2. In Caye, open **Plugins → Add plugin** and select the `.caye.zip` archive.
3. Approve the plugin permissions when prompted.

## Settings

Open **Plugins → Better Manga Reader → Settings** to change your default reader settings. Any changes made inside the reader apply to that title only.

## Permissions

- `api.read` — Read title info and your keybinding preferences.
- `api.library` — Load chapter lists and update title covers.
- `api.playback` — Read the current session and switch chapters.

## Known Limitations

- **Set as cover** requires admin permissions. All other features work for regular users.
- Settings and saved filter profiles are stored per browser and don't sync across devices.
- Border cropping and **Keep screen on** depend on image server and browser support.

## License

MIT — see [LICENSE](LICENSE).
