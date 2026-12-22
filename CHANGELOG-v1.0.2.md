# v1.0.2 — MAINTENANCE & IME FIX
- Audio: all sound playback removed from the runtime; audio settings removed.
- Maintenance: operations tab (ADMIN/OWNER) starts a server-side play lock, closes rooms, blocks score/reward and game RPCs, and shows a blocking screen within the 2-second polling interval under normal network conditions. Login and authorized administration remain available. Failed status verification also blocks play. Reopening returns to the lobby.
- Typing: direct half-width ASCII letters only, with composition/IME, paste, non-letter, repeat and background input blocked. OS IME mode itself cannot be read by web apps; detection uses keyboard/input/composition events.
- Profile: authenticated display name changes (existing 2–16 character validation); account ID and progress retained.
- Global reload: ADMIN/OWNER only; persistent reload revision, confirmation in admin UI, active compatible clients reload via status polling, closes active rooms.
- No-class-ID account registration retained. Existing database schema and stored accounts unchanged.
- Deploy using the existing Render configuration; run `npm ci && npm run build && npm test` locally.
