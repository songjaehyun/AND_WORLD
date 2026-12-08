# AND_WORLD

A browser **3D** hangout world: walk a shared **park** together, enter buildings (결혼식장 · 카페 · 노래방 · 사주집), and chat with whoever is nearby in the same scene. Social-first — gather close, talk, hang out. Buy and equip procedural cosmetics from a shop / wardrobe overlay. Player-facing UI copy is Korean.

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
| `VITE_ADMIN_USERNAME` | Optional (default `kohom0`) |
| `VITE_ADMIN_EMAIL` | Firebase admin account email |

Do **not** put a real admin password into Pages-bound `VITE_*` secrets for production. Use Firebase Email/Password for the admin user and RTDB `admins/{uid}: true`. A client-only shared password on public Pages is weak.

**Redeploy after changing secrets:** Vite bakes `VITE_*` values into the JS at build time. After adding or editing Actions secrets, re-run **Deploy GitHub Pages** (`workflow_dispatch` or push to `main`). Until that build finishes, Pages may still run an older bundle without `VITE_ADMIN_EMAIL` / username.

Also in Firebase Console → Authentication → Settings → **Authorized domains**, add `songjaehyun.github.io`.

## Quick start (local / two tabs)

```bash
npm install
cp .env.example .env   # fill Firebase and/or local admin placeholders
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

### Register / log in (players)

1. **Sign up** with username (login id), password, nickname (shown in the hangout), and email (stored for later recovery).
2. Or **Log in** with username + password.
3. Coins start at a small test balance. Shop → buy → Wardrobe → equip hat / clothes / shoes.
4. Open a second tab, log in as another account (or the same in mock — use another signup), walk near, confirm the equipped look syncs.

### Admin login (separate gate)

1. Open the **Admin** tab on the join screen (not the player forms).
2. Username defaults to configured `VITE_ADMIN_USERNAME` (placeholder / default `kohom0`).
3. Password comes only from local `.env` / secrets — never from the repo.
4. **Firebase path:** Email/Password user + RTDB `admins/{uid}: true` → unlimited coins (`∞` in UI).
5. **Mock path (no Firebase):** set `VITE_ADMIN_PASSWORD` in `.env` for local testing only.

Production should rely on Firebase Auth + authorized domains + RTDB rules so only admin UIDs get unlimited economy writes. Client-side password checks alone are not enough on public Pages.

#### End-to-end admin login test (Firebase / Pages)

1. In Firebase Console → Authentication, create (or confirm) an Email/Password user. Note its **uid** and email.
2. Set repository Actions secrets `VITE_ADMIN_EMAIL` = that email and optional `VITE_ADMIN_USERNAME` (default `kohom0`). Do **not** add an admin password secret for Pages.
3. In RTDB, set `admins/{uid}` = `true` for that user’s uid (seed outside the repo).
4. Publish starter rules from `database.rules.json` (or the JSON below) so authenticated users can **read their own** `admins/{uid}` node. Locked-down rules that deny this read show **RTDB permission denied** on the Admin tab.
5. Re-run **Deploy GitHub Pages**, wait for success, hard-refresh the site.
6. Confirm the footer/hint shows Firebase detected.
7. Admin tab → username `kohom0` (or your `VITE_ADMIN_USERNAME`) → Firebase password for that email → Enter.
8. Expect HUD coins `∞` and shop purchases without balance errors.
9. Negative checks (safe messages, no password in console logs):
   - Wrong password → **Invalid admin credentials.**
   - Correct password but missing / non-`true` `admins/{uid}` → not in RTDB admins/{uid}.
   - Rules denying `admins/$uid` read for `auth.uid === $uid` → **RTDB permission denied**.
   - Host missing from Authorized domains → **Unauthorized domain**.
   - Missing bake of `VITE_ADMIN_EMAIL` → message to set `VITE_ADMIN_EMAIL` (redeploy after secret).

**Production triage (Pages):** Inspect the deployed `/AND_WORLD/assets/index-*.js` for baked `VITE_ADMIN_EMAIL` / `VITE_ADMIN_USERNAME`. If they already match the Firebase Email/Password admin and Auth authorized domains include `songjaehyun.github.io`, a generic failure was previously hiding either a wrong password or an RTDB rules block on `admins/{uid}` reads — this build surfaces those reasons on the Admin tab.

### Coin earn (rewarded ads)

Regular players tap **광고 보고 코인 받기** on the economy HUD (or shop footer). Finishing a rewarded ad grants coins into `users/{uid}/economy` (same path as shop). Early close = no coins. Limits: **75** coins · daily cap **5** · **45s** cooldown (persisted on the economy node). Admins already have unlimited coins and do not see the button.

#### Web vs native (important)

AND_WORLD is a **browser** hangout (Vite), not a native Android APK. The **AdMob Mobile Ads SDK cannot run** in a normal tab. Live earn uses:

1. **AdSense site tag** (`ca-pub-…`) in `index.html` for site verification / inventory.
2. **Google Ad Placement API** (H5 Games Ads) — `adBreak({ type: 'reward' })` — via `GoogleRewardedAdProvider`.
3. AdMob app / rewarded unit IDs are still configured (`data-admob-rewarded-slot`) for future **WebView** hosts; they do not unlock native SDK fill in desktop Chrome by themselves.

#### If the modal says「광고를 불러오지 못했습니다」(expected while under review)

Live fill needs Google to approve the property. Common today:

1. **AdMob app status =「검토 필요」** — rewarded / H5 inventory is often empty until review finishes. The game must **not** credit coins; the modal stays open with **다시 시도** / **닫기**.
2. **AdSense site** for `andworld.site` — add the site, place the site tag (already in `index.html`), wait for approval / ads.txt if required.
3. **H5 Games Ads** — in AdSense, enable HTML5 games ads / Ad Placement for the site when available.

Until approval, either wait, or for **local/PC earn testing only**:

```bash
# .env
VITE_ADS_FORCE_STUB=true
```

Then rebuild. Stub simulates a short watch and grants 75 coins — **never** silent-fallback on production live no-fill.

#### Env (PC build → OCI `/AND_WORLD/`)

Copy `.env.example` → `.env` on the machine that runs `npm run build`. Vite bakes `VITE_*` at build time.

| Variable | Purpose | Default if unset |
|----------|---------|------------------|
| `VITE_ADSENSE_CLIENT` | AdSense client / site tag | `ca-pub-8715935220766558` |
| `VITE_ADMOB_APP_ID` | AdMob app id (WebView / metadata) | `ca-app-pub-8715935220766558~7525370755` |
| `VITE_ADMOB_REWARDED_AD_UNIT_ID` | AdMob rewarded unit | `ca-app-pub-8715935220766558/2631749680` |
| `VITE_ADS_FORCE_STUB` | `true` → always use stub (local earn testing) | off |

**Stub only when** `VITE_ADS_FORCE_STUB=true` (or AdSense client missing after env+fallback). Failed live loads stay in the modal with a Korean error — they do **not** vanish and do **not** silently grant stub coins.

**Local stub testing:** set `VITE_ADS_FORCE_STUB=true`, then `npm run dev` / rebuild. Dev server also sets `data-adbreak-test="on"` on the AdSense tag for Placement API test creatives when not forcing stub.

**Pull + redeploy (OCI):**

```bash
git fetch origin
git checkout cursor/rewarded-ads-web-e4fe
git pull origin cursor/rewarded-ads-web-e4fe
# optional: VITE_ADS_FORCE_STUB=true in .env while AdMob is「검토 필요」
npm run build
# upload dist/ to nginx /AND_WORLD/, hard-refresh https://andworld.site
```

Provider code: `src/economy/ads/` (`createRewardedAdProvider`, `GoogleRewardedAdProvider`, `StubRewardedAdProvider`).

### Stubbed (not in this release)

- **Email recovery codes** — “Find id / password via email (soon)”; email is stored on the profile for a future code flow.

### Test proximity chat with two clients (no Firebase)

1. Sign up / log in on two tabs with different accounts.
2. Walk near each other and press **Enter**, type a short message, send.
3. Speech bubbles appear above characters; the dock shows nearby lines.
4. Walk far apart (~280 world units) — distant lines drop. Your own bubble/log lines still show.

Without Firebase, presence + chat sync across same-browser tabs via `BroadcastChannel`. Accounts and economy persist in `localStorage` for that browser.

## Controls

| Action | Input |
|--------|--------|
| Move | WASD or arrow keys; on phones/tablets a left virtual joystick (touch / coarse pointer) |
| Open chat | Enter |
| Send | Enter while chat focused |
| Leave chat / close panels / move again | Esc |
| Shop / Wardrobe | HUD buttons (overlays; hangout stays visible) |
| Earn coins (players) | **광고 보고 코인 받기** (HUD / shop; rewarded ad → grant) |
| Wedding codes (admin) | **결혼식 코드** HUD button |

Korean (and other) input is supported in the chat field. Movement pauses while chat, economy panels, or the ad modal are focused.

### Coded rooms (결혼식장 · 노래방)

| Place | Who creates codes | Cap | TTL | Enter |
|-------|-------------------|-----|-----|-------|
| 결혼식장 | Admin only (**결혼식 코드** panel) | 5 | 1 hour | Door → 예 → enter valid code |
| 노래방 | Any player at the door | 6 | 30 minutes | Door → 예 → join code **or** 새 방 만들기 |
| 카페 | — | — | — | Open enter (예/아니오 only) |
| 사주집 | — | — | — | Open enter (예/아니오 only); talk to NPC — four pillars via `manseryeok` (KASI), plus fun interpretive copy |

Presence uses `scene` + `roomKey` (`wedding:CODE` / `karaoke:CODE`) so different codes are separate hangouts. Expired rooms are pruned on list/join (Firebase RTDB + mock `localStorage`).

## Firebase setup (shared multiplayer + accounts)

1. [Firebase Console](https://console.firebase.google.com/) → your project.
2. Add / use a **Web app** and copy the config object into `.env`.
3. Enable **Authentication → Sign-in method → Email/Password** (required for player + admin accounts). Anonymous may remain enabled as a fallback but hangout entry is account-based.
4. Create a **Realtime Database**.
5. Copy `.env.example` → `.env` and fill (including admin placeholders — never real secrets in git).
6. **Seed an admin user outside the repo:** create the Email/Password user in Console, copy its uid, set `admins/{uid}: true` in RTDB. Set `VITE_ADMIN_EMAIL` to that user’s email and `VITE_ADMIN_USERNAME=kohom0` (or your chosen login id).
7. Publish **Realtime Database rules**. Starter file in-repo: [`database.rules.json`](./database.rules.json) (no secrets). Paste into Console → Realtime Database → Rules, or deploy with the Firebase CLI. The important admin gate:

```json
"admins": {
  "$uid": {
    ".read": "auth != null && auth.uid === $uid",
    ".write": false
  }
}
```

If `.read` is denied for the signed-in uid, admin login authenticates then fails with **RTDB permission denied reading admins/{uid}**. Seed `admins/{uid}: true` in the Data tab; keep `.write: false` so clients cannot self-promote.

Full starter (same as `database.rules.json`):

```json
{
  "rules": {
    "usernames": {
      "$name": {
        ".read": true,
        ".write": "!data.exists() && auth != null && newData.child('uid').val() === auth.uid"
      }
    },
    "admins": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": false
      }
    },
    "users": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        "profile": {
          ".write": "auth != null && auth.uid === $uid"
        },
        "economy": {
          ".write": "auth != null && auth.uid === $uid"
        }
      }
    },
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
        },
        "codedRooms": {
          "wedding": {
            ".read": "auth != null",
            "$code": {
              ".write": "auth != null && ((!data.exists() && root.child('admins').child(auth.uid).val() === true && newData.child('kind').val() === 'wedding' && newData.child('code').val() === $code && newData.child('createdBy').val() === auth.uid && newData.child('createdAt').isNumber() && newData.child('expiresAt').isNumber()) || (data.exists() && data.child('expiresAt').val() < now))"
            }
          },
          "karaoke": {
            ".read": "auth != null",
            "$code": {
              ".write": "auth != null && ((!data.exists() && newData.child('kind').val() === 'karaoke' && newData.child('code').val() === $code && newData.child('createdBy').val() === auth.uid && newData.child('createdAt').isNumber() && newData.child('expiresAt').isNumber()) || (data.exists() && data.child('expiresAt').val() < now))"
            }
          }
        }
      }
    }
  }
}
```

Note: unlimited admin coins are enforced in the client when `admins/{uid}` is true; production should also constrain economy writes with rules / Cloud Functions so non-admins cannot mint coins.

### Data paths

| Path | Purpose |
|------|---------|
| `usernames/{username}` | Login index: `uid`, `email` |
| `users/{uid}/profile` | `username`, `nickname`, `email`, `createdAt` |
| `users/{uid}/economy` | `coins`, `owned[]`, `equipped{hat,clothes,shoes}`, `adEarn{dayKey,count,lastAt}` |
| `admins/{uid}` | `true` for admin unlimited coins |
| `rooms/{roomId}/players/{uid}` | Presence: `name`, `x`, `y`, `color`, `equipped`, `scene`, `roomKey`, `updatedAt` |
| `rooms/{roomId}/messages/{msgId}` | Ephemeral speech |
| `rooms/{roomId}/codedRooms/wedding/{code}` | Admin wedding rooms (`createdAt`, `expiresAt`, …) |
| `rooms/{roomId}/codedRooms/karaoke/{code}` | Player karaoke rooms |

### Scenes (multiplayer)

Presence field `scene` is one of: `park` | `wedding` | `cafe` | `karaoke` | `saju`. Coded buildings also set `roomKey` (`wedding:ABCD12` / `karaoke:…`); park, cafe, and saju use `roomKey: null`.

- Local enter/exit always works (door confirm → optional code → load interior / return to park).
- Clients only **render remotes that share the local `scene` + `roomKey`**, and proximity chat matches the same partition.
- Firebase / BroadcastChannel publish `scene` + `roomKey` with position updates. Older clients missing `scene`/`roomKey` are treated as `park` / `null`.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Local dev server (`base` `/`) |
| `npm run build` | Typecheck + production build (`base` `/AND_WORLD/` for Pages) |
| `npm run preview` | Preview production build at `http://localhost:4173/AND_WORLD/` |

Deploy: `.github/workflows/deploy-pages.yml` on every push to `main` (and `workflow_dispatch`).

## Stack

- [Vite](https://vitejs.dev/) + TypeScript
- [Three.js](https://threejs.org/) — 3D park + interiors, procedural characters, camera follow
- [Firebase](https://firebase.google.com/) — Email/Password auth + Realtime Database presence/chat/economy

Characters, park props, and building meshes are original procedural geometry (no third-party IP).

## Project layout

```
src/
  auth/         player signup/login + recovery stub; admin entry wiring
  config/       env + Firebase init
  economy/      catalog, coins, shop logic, admin gate, rewarded-ad adapter (AdSense H5 + stub)
  net/          presence + proximity chat (Firebase + mock), scene + roomKey
  rooms/        coded wedding/karaoke room store (Firebase + mock), TTL/caps
  world/        Three.js boot, park, interiors, characters, overlays, scenes
  ui/           auth, HUD, shop/wardrobe, wedding admin codes, chat, door prompt
```

## Korean smoke test (park + buildings)

1. `npm install && npm run dev` → 회원가입 / 로그인 (Korean tabs).
2. Confirm park: grass, paths, trees, benches, three distinctive labeled buildings.
3. **카페:** door → `{이름} 들어가시겠습니까?` → **예** enters (no code).
4. **결혼식장 (admin):** Admin login → **결혼식 코드** → create code → player door → 예 → enter that code (invalid code blocked). TTL 1h, max 5.
5. **노래방:** door → 예 → **새 방 만들기** (code shown in HUD) or join an existing code. Same code → same room; different codes do not see each other. TTL 30m, max 6.
6. Inside, exit door → `공원으로 나가시겠습니까?` → **예** returns to park.
7. Shop / wardrobe / proximity chat still work; remotes require matching `scene` + `roomKey`.

## License

MIT (add a `LICENSE` file when you choose one for the repo).
