# Manga Webview

A Caye plugin that adds external browser buttons to manga pages and the manga reader.

## Supported Sources

| Placement | Sources | Opens |
| --- | --- | --- |
| Main manga page & Quick View (`item_details`) | Atsumaru, FanFox, Komiku, KuraManga, MangaBall, MangaBuddy, MangaDex, MangaFire, MangaFlix, MangaFreak, MangaKatana, MangaLib, Mangapill, Mangas Origines, MangaTaro, MangaUnion, MyNimeKu (Manga), NihonKuni, WeebCentral, ZazaZa | Series page |
| Manga reader (`reader_controls`) | Atsumaru, FanFox, Komiku, KuraManga, MangaBall, MangaBuddy, MangaFlix, MangaFreak, MangaKatana, MangaLib, Mangapill, Mangas Origines, MangaTaro, MangaUnion, MyNimeKu (Manga), NihonKuni, WeebCentral, ZazaZa | Current chapter |
| Manga reader (`reader_controls`) | MangaFire | Series page |
| Both | Local library, torrents, magnets, files | Hidden |

Additional sources can be added via custom URL templates in Settings.

## Installation

### Repository (recommended)

1. In Caye, open **Plugins → Repositories → Add repository**.
2. Enter `Khemanshu-S/kaye-plugins` in the address field and click **Add**.
3. Open **Browse** and install **Manga Webview**.

### Manual

1. Download `manga-webview-1.0.0.caye.zip` (or pack it yourself).
2. In Caye, open **Plugins → Add plugin** and select the `.caye.zip` archive.
3. Approve the plugin permissions when prompted.

## Settings

Under **Plugins → Manga Webview → Settings**, use **Custom URL templates** to override any built-in source or add new ones with semicolon-separated `match=template` rules.

Placeholders: `{mangaId}`, `{chapterId}`, `{chapterNumber}`, `{nativeId}`

Example: `mangaflix=https://mangaflix.net/manga/{mangaId}`

## Known Limitations

- Only **Atsumaru** and **WeebCentral** have been tested.
- **MangaDex (reader):** Intentionally omitted. Caye doesn't expose the active chapter's source ref, language, or scanlator in the reader session.
- **MangaFire (reader):** Falls back to the series page (`https://mangafire.to/title/{hid}`).
- **MangaFlix:** Behind Cloudflare, so its web routes could not be verified.

## License

MIT — see [LICENSE](LICENSE).
