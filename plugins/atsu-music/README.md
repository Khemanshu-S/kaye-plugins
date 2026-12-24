# Atsu Music

A Caye plugin that plays page-synced chapter music from Atsumaru (`backreef.atsumaru:source`) inside the manga reader.

## Features

- Adds a toggle button to the reader top bar (`reader_controls`) only on Atsumaru chapters that include background music.
- Starts and fades music automatically across each cue's page range (`startPage`–`stopPage`) in both paged and vertical scroll layouts.

## Installation

### Repository (recommended)

1. In Caye, open **Plugins → Repositories → Add repository**.
2. Enter `Khemanshu-S/kaye-plugins` in the address field and click **Add**.
3. Open **Browse** and install **Atsu Music**.

### Manual

1. Download `atsu-music-1.0.0.caye.zip` (or pack it yourself).
2. In Caye, open **Plugins → Add plugin** and select the `.caye.zip` archive.
3. Approve the plugin permissions when prompted.

## Permissions

- `api.read` — Resolve the active manga and chapter IDs for `backreef.atsumaru:source`.
- `cache` — Cache chapter BGM metadata responses in memory.
- `http:https://atsu.moe` — Fetch chapter BGM cues from `/api/read/chapter`.
- `http:https://cdn.atsu.moe` — Fetch chapter audio files from `/static/bgm/...`.

## Known Limitations

- Tracks larger than 16 MiB are rejected (`caye.http` response body limit).
- Browsers may block autoplay on a deep-linked chapter load before any user interaction; clicking the music button (or interacting with the reader) unlocks playback without turning music off.

## License

MIT — see [LICENSE](LICENSE).
