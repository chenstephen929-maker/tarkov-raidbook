# Raidbook

The user interface and documentation are in Simplified Chinese. This is a static, unofficial Escape from Tarkov companion for use outside the game.

- Serve only `public/`. All asset paths must work under a repository subpath.
- No build or API key is required. Use Python 3.10+ and Node.js 20+ for development. Run `sh tools/check.sh` from the repository root to verify assets, coordinates, JavaScript syntax and HTTP responses. Start the preview with `sh tools/preview.sh` on port 8744.
- The committed snapshots support offline testing. Keep PvP and PvE data separate, preserve missing quotes, and avoid inventing coordinates. External data refresh is optional. Instructions are in README.md.
- Retain the map attribution, noncommercial license and notices in public/maps. Keep scripts, credentials and caches outside public/.

