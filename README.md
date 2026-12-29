# AD5M Control Center — Community Edition

**v0.1.0-ad5m.1** · Adapted for **Flashforge Adventurer 5M (AD5M / 5M Pro)** · Android 8.0+

Forked and adapted from [kokozero/ad5x-control-center](https://github.com/kokozero/ad5x-control-center) under GNU GPL v3 (`GPL-3.0-only`). All credit for the original architecture and UI goes to @KokoZero and contributors.

**English (default) · Español · 简体中文 · Français · Deutsch · Português · Italiano · 日本語 · Polski · Nederlands · 한국어**

On first use the app defaults to English and supports switching between 11 languages. A manual selection takes priority and is saved locally.

**Give an old Android tablet or phone a new life as a dedicated 3D printer dashboard.**

A free, open-source, local-network Android app for the Flashforge Adventurer 5M / 5M Pro. It does not need a computer, a cloud service, an account, a subscription or an internet connection for local monitoring.

**Independent community project. Not affiliated with or endorsed by Flashforge.**

## Key AD5M adaptations

- Separate Android package (`es.ad5m.control.community`) and label (`AD5M Control Center CE`) so it can coexist side-by-side with the AD5X app.
- Single-spool filament card replacing the 4-slot AD5X IFS station, plus single active-spool tracking and checks in Workshop.
- Added AD5M telemetry fields (`lightStatus`, `internalFanSpeed`, `chamberFanSpeed`, `nozzleModel`, `filamentStatus`, `rightFilamentType`).
- Added guarded chamber LED light controls (`LIGHT_ON` / `LIGHT_OFF` → `lightControl_cmd` with `status: open/close` and readback verification).
- Added custom nozzle and bed target temperature control (`TEMP:<nozzle>:<bed>` → `temperatureCtl_cmd`) when idle, printing, or paused, alongside quick preheat presets.
- Camera view supports both single JPEG snapshots (`?action=snapshot`) and persistent MJPEG stream fallback (`?action=stream`) on port `8080`.
- Build script (`scripts/build-direct.sh`) supports `javac --release 8` (no external ECJ jar needed) and auto-detects installed Android SDK platforms (`android-34`/`android-35`/latest).
- Upstream AD5X update check endpoint cleared so AD5X releases are not flagged as updates for AD5M.

## What it does

- Live print progress, elapsed and remaining time, current layer and printer state, plus an estimated finish time from a recent active-print reading.
- Switch between 11 languages, or use the large, read-only instrument view with progress, finish time, temperatures and material status.
- Extruder and bed temperatures, target values, and a 15-minute chart that continues collecting measurements while the foreground monitor service runs.
- Active spool status, print speed, part-cooling fan and nozzle model information when reported by the printer.
- Confirmed pause, resume, cancel, idle preheating, custom nozzle/bed target temperatures, heater shutdown, chamber light on/off, speed and part-cooling fan adjustments. Controls are restricted by printer state.
- Print history (up to 200 observed jobs) and Android notifications.
- **Workshop**: estimated material/electricity costs, manual spool inventory, history statistics, configurable maintenance interval, editable PLA/PETG/TPU preheat presets, optional LAN camera snapshots/stream.
- Filament check: advisory comparison of whole-job estimated mass with recorded stock on the active spool, and a manual slicer-based check in Workshop.
- **Personalisation:** choose mint, blue or violet accents, swap the print and temperature panels, and hide chart or spool details without hiding temperatures, progress or warnings. Settings persist locally.
- Local demo mode with simulated readings; it never sends printer commands.

No advertising, analytics or cloud telemetry is included. No Excel export.

## Compatibility and status

| Item | Status |
|---|---|
| Printer | Flashforge Adventurer 5M / 5M Pro, LAN-only mode; community-documented API |
| Android | Android 8.0+ (API 26), target/compile SDK 34 |
| Interface | 11 languages (English default) |
| Camera | Optional; supports `:8080/?action=snapshot` and MJPEG `:8080/?action=stream` fallback |
| Version | `0.1.0-ad5m.1` |

The application ID `es.ad5m.control.community` is separate from `es.ad5x.control.community` and stores its own local preferences (`local_printer`, `ad5m_jobs`, `ad5m_workshop`).

Other models, firmware versions and Android devices are **not guaranteed**.

## Safety, estimates and privacy

- This is not a safety system or a substitute for attending the printer. Remain near it during heating and control actions. For an emergency use the printer's physical controls.
- Commands require an explicit confirmation, recent data, native allowlist/state validation and a fresh preflight query. They are sent at most once per request; an acknowledgment is not proof of success. Verify physical results. The app cannot atomically lock the printer against simultaneous external control.
- Stopping the monitoring service does **not** shut off heaters or stop a print. The foreground service can still be interrupted by Android, reboot, a network outage or loss of power.
- Local HTTP is not encrypted. Keep the printer and app on a trusted LAN; do not expose printer ports to the internet.
- Connection settings are stored in Android app-private preferences (no additional encryption); backups are disabled. Never post screenshots or bug reports containing your SN, PIN or private network information.
- Update checks are disabled by default (`UpdateChecker.RELEASES` and `API` are empty until configured by a fork maintainer).
- Private VPN routing may work with the existing private IPv4 connection; see [VPN test guide](docs/VPN.md).
- The finish time is an estimate based on a recent firmware reading; it disappears when the print is paused, data is stale, or the remaining time is unavailable.
- Filament warnings are visual advisories, not sensor measurements or automatic pauses. Spool stock is manually adjusted and firmware weight is an estimate.
- Camera views are optional and only requested while the Camera tab is visible and enabled. Opening the stream in your browser is an explicit action.

## Build from source

Build with the Gradle wrapper (`./gradlew :app:assembleDebug`) or open this folder in Android Studio.

Alternatively, run the direct SDK build script (requires Android SDK build-tools/platform and JDK or `ECJ_JAR`):

```sh
bash scripts/build-direct.sh
```

See [build & release guide](docs/BUILD.md) for direct Android SDK build, signing, and test details. The repository does **not** contain signing keys, passwords, binaries of third-party tools, or personal credentials.

## Project structure

- `app/src/main/java/es/ad5m/control/community/` — LAN HTTP client, foreground monitoring, state and command policy, camera client, local persistence, WebView bridge.
- `app/src/main/assets/` — offline HTML, CSS and JavaScript dashboard, workshop, and 11 locale dictionaries.
- `tests/` — Java and JavaScript unit tests, simulated native bridge and browser integration tests.
- `scripts/` — direct unsigned build and standalone JVM tests.
- [API notes and constraints](docs/API.md) — community protocol references and safety boundaries.
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

## License

GNU General Public License, version 3 only (**GPL-3.0-only**). See [LICENSE](LICENSE). You can use, study, modify and redistribute the project under its terms. Redistributed modified covered versions must preserve the applicable license and corresponding source obligations. Commercial use is allowed by GPL v3; this project intends to provide free downloads.

The software comes with no warranty. Product names identify compatible hardware and do not imply endorsement. No Flashforge logos, proprietary firmware, or vendor application assets are included.

Original AD5X project initiated by [@KokoZero](https://github.com/KokoZero). See [CREDITS.md](CREDITS.md).
