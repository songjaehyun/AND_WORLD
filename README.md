# AND_WORLD

A browser-based, top-down multiplayer play world. Walk around with WASD or arrow keys; when Firebase is configured, other players appear in near real time.

## Quick start (solo / local)

No Firebase required for basic movement.

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`), pick a name, and click **Step inside**.

- **Solo mode** runs when Firebase env vars are missing or still placeholders.
- **Same-machine tabs** sync through `BroadcastChannel` (handy before Firebase is wired).

## Firebase setup (shared multiplayer)

1. [Create a Firebase project](https://console.firebase.google.com/).
2. Add a **Web app** and copy the config object.
3. Enable **Authentication → Sign-in method → Anonymous**.
4. Create a **Realtime Database** (not Firestore-only for this baseline). Start in **test mode** for dev, then tighten rules before production.
5. Copy `.env.example` to `.env` and fill values from the Firebase console:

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

6. Suggested dev **Realtime Database rules** (restrict before launch):

```json
{
  "rules": {
    "rooms": {
      "$roomId": {
        "players": {
          "$uid": {
            ".read": true,
            ".write": "$uid === auth.uid"
          }
        }
      }
    }
  }
}
```

7. Restart `npm run dev` after changing `.env`.

Player records live at `rooms/{VITE_ROOM_ID}/players/{uid}` with `name`, `x`, `y`, `color`, and `updatedAt`. Entries are removed on disconnect via `onDisconnect`.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Local dev server |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Preview production build |

## Stack

- [Vite](https://vitejs.dev/) + TypeScript
- [Phaser 3](https://phaser.io/) — movement and world rendering
- [Firebase](https://firebase.google.com/) — anonymous auth + Realtime Database presence

## Project layout

```
src/
  config/       env + Firebase init
  net/          presence (Firebase + mock fallback)
  game/         Phaser boot + World scene
  ui/           HUD / join shell
```

## License

MIT (add a `LICENSE` file when you choose one for the repo).