# AND_WORLD

A browser **3D** hangout world: walk a shared clearing together and chat with whoever is nearby. Social-first — gather close, talk, hang out.

## Play here

**Public URL:** [https://songjaehyun.github.io/AND_WORLD/](https://songjaehyun.github.io/AND_WORLD/)

After merge, GitHub Actions builds and deploys `main` to GitHub Pages. Until Firebase Actions secrets are set (below), the live site runs in **mock/solo** mode — same-browser tabs still sync via `BroadcastChannel`; true cross-device multiplayer needs secrets + Firebase authorized domain `songjaehyun.github.io`.

### First-time Pages enable (if the URL 404s)

Repo **Settings → Pages → Build and deployment → Source: GitHub Actions**. One click after the deploy workflow lands on `main`.

### Online multiplayer on Pages (Actions secrets)

Do **not** commit `.env`. Add these repository secrets (**Settings → Secrets and variables → Actions**), then re-run **Deploy GitHub Pages**:

| Secret | Same as local `.env` |
|--------|----------------------|
| `VITE_FIREBASE_API_KEY` | Web app config |
| `VITE_FIREBASE_AUTH_DOMAIN` | Web app config |
| `VITE_FIREBASE_DATABASE_URL` | Realtime Database URL |
| `VITE_FIREBASE_PROJECT_ID` | Web app config |
| `VITE_FIREBASE_STORAGE_BUCKET` | Web app config |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Web app config |
| `VITE_FIREBASE_APP_ID` | Web app config |
| `VITE_ROOM_ID` | Optional (default `lobby`) |

Also in Firebase Console → Authentication → Settings → **Authorized domains**, add `songjaehyun.github.io`.

## Quick start (local / two tabs)

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

### Test proximity chat with two clients (no Firebase)

1. Open two browser tabs (or windows) on the same origin.
2. Join with different names in each.
3. Walk near each other and press **Enter**, type a short message, send.
4. Speech bubbles appear above characters; the dock shows nearby lines.
5. Walk far apart (~280 world units on the ground plane) — the other person’s lines drop from your dock and their bubble no longer counts as “nearby.” Your own bubble/log lines still show.

Without Firebase, presence + chat sync across same-browser tabs via `BroadcastChannel`.

### Test with Firebase (required for true online multiplayer)

1. Configure `.env` (see below) and restart `npm run dev`.
2. Open the app on two devices / browsers / private windows (not only same-tab BroadcastChannel).
3. Join the same `VITE_ROOM_ID`, walk into range, chat.

## Controls

| Action | Input |
|--------|--------|
| Move | WASD or arrow keys |
| Open chat | Enter |
| Send | Enter while chat focused |
| Leave chat / move again | Esc |

Korean (and other) input is supported in the chat field. Movement pauses while the chat input is focused.

## Firebase setup (shared multiplayer)

Firebase project can already exist — paste **Web app** config into a local `.env` only (never commit secrets; do not paste keys into chat).

1. [Firebase Console](https://console.firebase.google.com/) → your project.
2. Add / use a **Web app** and copy the config object into `.env`.
3. Enable **Authentication → Sign-in method → Anonymous**.
4. Create a **Realtime Database** (this client uses RTDB, not Firestore-only).
5. Copy `.env.example` → `.env` and fill:

| Variable | Source |
|----------|--------|
| `VITE_FIREBASE_API_KEY` | Web app config |
| `VITE_FIREBASE_AUTH_DOMAIN` | Web app config |
| `VITE_FIREBASE_DATABASE_URL` | Realtime Database URL |
| `VITE_FIREBASE_PROJECT_ID` | Web app config |
| `VITE_FIREBASE_STORAGE_BUCKET` | Web app config |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Web app config |
| `VITE_FIREBASE_APP_ID` | Web app config |
| `VITE_ROOM_ID` | Optional room slug (default `lobby`) |

6. Suggested **Realtime Database rules** (tighten before production):

```json
{
  "rules": {
    "rooms": {
      "$roomId": {
        "players": {
          "$uid": {
            ".read": "auth != null",
            ".write": "auth != null && $uid === auth.uid"
          }
        },
        "messages": {
          ".read": "auth != null",
          "$msgId": {
            ".write": "auth != null && (
              (!data.exists() && newData.child('senderId').val() === auth.uid && newData.child('text').isString() && newData.child('text').val().length > 0 && newData.child('text').val().length <= 80) ||
              (data.exists() && (
                data.child('senderId').val() === auth.uid ||
                data.child('expiresAt').val() < now
              ))
            )"
          }
        }
      }
    }
  }
}
```

7. Restart `npm run dev` after changing `.env`.

### Data paths

| Path | Purpose |
|------|---------|
| `rooms/{roomId}/players/{uid}` | Presence: `name`, `x`, `y`, `color`, `updatedAt` (removed on disconnect) |
| `rooms/{roomId}/messages/{msgId}` | Ephemeral speech: `senderId`, `senderName`, `text`, `x`, `y`, `createdAt`, `expiresAt` |

Presence `x`/`y` are ground-plane coordinates (Three.js `x` / `z`). Messages are short-lived (~18s). Clients filter by a **~280 unit proximity radius** (own messages always visible) and periodically prune expired RTDB nodes.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Local dev server (`base` `/`) |
| `npm run build` | Typecheck + production build (`base` `/AND_WORLD/` for Pages) |
| `npm run preview` | Preview production build at `http://localhost:4173/AND_WORLD/` |

Deploy: `.github/workflows/deploy-pages.yml` on every push to `main` (and `workflow_dispatch`).

## Stack

- [Vite](https://vitejs.dev/) + TypeScript
- [Three.js](https://threejs.org/) — 3D clearing, procedural characters, camera follow
- [Firebase](https://firebase.google.com/) — anonymous auth + Realtime Database presence/chat

Characters are original procedural meshes (no third-party IP).

## Project layout

```
src/
  config/       env + Firebase init
  net/          presence + proximity chat (Firebase + mock)
  world/        Three.js boot, environment, characters, overlays
  ui/           HUD / join / chat dock
```

## License

MIT (add a `LICENSE` file when you choose one for the repo).
