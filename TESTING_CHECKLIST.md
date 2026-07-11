# Final testing checklist

## Local startup

- [ ] Backend starts without traceback.
- [ ] `http://localhost:8000/health` returns status `ok`.
- [ ] Swagger opens at `http://localhost:8000/docs`.
- [ ] Frontend opens at `http://localhost:3000`.
- [ ] Browser console has no repeating errors.

## Dashboard

- [ ] Zoom-style header and action cards render.
- [ ] Two seeded upcoming meetings appear.
- [ ] Two seeded recent meetings appear.
- [ ] Refresh button reloads data.
- [ ] Copy invite writes a valid frontend URL.

## Instant meeting

- [ ] New Meeting creates a unique 10-digit meeting code.
- [ ] Browser moves to device preview.
- [ ] Host participant session exists.
- [ ] Camera and microphone permission request appears.
- [ ] Permission denial falls back gracefully.

## Join meeting

- [ ] Plain 10-digit ID is accepted.
- [ ] IDs containing spaces or dashes are accepted.
- [ ] Full invite URL is accepted.
- [ ] Empty/short display name is rejected.
- [ ] Invalid meeting ID shows `Meeting not found`.
- [ ] Ended meeting cannot be joined.

## Schedule meeting

- [ ] Title is required.
- [ ] Past date/time is rejected.
- [ ] Duration list works.
- [ ] Successful schedule shows ID and invite.
- [ ] Scheduled meeting appears on dashboard.
- [ ] Meeting creator sees Start; other seeded meetings show Join.

## Meeting room

- [ ] Local tile appears.
- [ ] Mic toggle stops and restores audio track.
- [ ] Camera toggle hides and restores local video.
- [ ] Participant count updates.
- [ ] Second browser receives remote video/audio.
- [ ] Chat appears in both browsers.
- [ ] Media icons synchronize.
- [ ] Copy invite works.
- [ ] Participant refresh reconnects.
- [ ] Explicit leave stops browser camera indicator.

## Host controls

- [ ] Mute All disables participant microphones.
- [ ] Remove closes target participant room.
- [ ] End sends all participants to the ended state.
- [ ] Ended meeting appears in Recent Meetings after refresh.

## Responsive design

- [ ] Dashboard works around 375 px width.
- [ ] Forms are usable on mobile.
- [ ] Meeting toolbar remains accessible.
- [ ] Side panel becomes a mobile overlay.
- [ ] Video grid adapts to participant count.

## Deployment

- [ ] Frontend uses HTTPS.
- [ ] Backend health URL is public.
- [ ] `NEXT_PUBLIC_API_URL` uses deployed backend.
- [ ] `NEXT_PUBLIC_WS_URL` uses `wss://`.
- [ ] Backend `FRONTEND_URL` exactly matches Vercel URL.
- [ ] SQLite persistent disk is mounted.
- [ ] Two separate devices/networks can join.
- [ ] Public GitHub repository contains no `.env` files.
- [ ] README includes final GitHub and deployment links if desired.
- [ ] Submission form placeholders are replaced.
