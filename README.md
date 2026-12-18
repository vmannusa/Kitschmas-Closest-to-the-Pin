# KITSCHMAS: Closest to the Pin

A zero-build, live multiplayer Christmas movie trivia party game styled like an Augusta National golf tournament meets Kitschmas. Players compete across **22 championship holes** using *The Price Is Right* / Closest-to-the-Pin rules, complete with an interactive SVG putting green, synthesized Web Audio clubhouse sound effects, a live 22-hole scorecard, and a White Elephant pick tracker.

## Architecture (Zero-Build & Free Services Only)

This repository is intentionally flat and requires **no Node.js, no bundler, and no build step**:

- `index.html` — Complete single-file web application (HTML5, CSS3, ES JavaScript, inline SVG putting green, pure JS/SVG QR code generator, Web Audio synthesizer).
- `config.js` — Firebase configuration (`window.KITSCHMAS_FIREBASE = null` by default for instant offline / local play).
- `database.rules.json` — Firebase Realtime Database security and validation rules.
- `manifest.webmanifest` — Installable Progressive Web App metadata.
- `README.md` — Deployment and setup guide.

---

## Play Modes

1. **Offline / Pass-and-Play (Default)**: Works immediately out of the box when `config.js` is `null`. Add players in the lobby and pass one phone/laptop around (or use Quick Host Entry).
2. **Local Multi-Tab Simulation (`?net=local`)**: Append `?net=local` to the URL (or click **Multi-Tab Demo** in the lobby) to test real-time Host + Guest multiplayer across multiple browser tabs via `BroadcastChannel` and `localStorage`—no Firebase account needed.
3. **Live Multiplayer (Free Firebase Spark Plan)**: Host on a TV/laptop and let every guest join from their own phone using a 4-letter room code or QR code.

---

## Deploying to GitHub Pages (Free)

1. Create a new public GitHub repository (e.g., `kitschmas-closest-to-the-pin`).
2. Upload these 5 root files (`index.html`, `config.js`, `database.rules.json`, `manifest.webmanifest`, `README.md`) to the `main` branch.
3. Go to **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, and click **Save**.
5. Your game will be live at `https://<your-username>.github.io/<repo-name>/` within a minute.

---

## Enabling Live Multiplayer with Firebase (Free Spark Plan)

Firebase's **Spark Plan** is completely free and easily handles holiday parties.

### Step 1: Create a Firebase Project
1. Open the [Firebase Console](https://console.firebase.google.com/) and click **Add project**.
2. Name your project (e.g., `kitschmas-pin`) and disable Google Analytics if you don't need it.

### Step 2: Enable Anonymous Authentication
1. In the left sidebar, go to **Build → Authentication** and click **Get started**.
2. Open the **Sign-in method** tab, click **Anonymous**, toggle **Enable**, and click **Save**.
3. Guests will authenticate silently in the background—no accounts or passwords required.

### Step 3: Create a Realtime Database & Apply Rules
1. Go to **Build → Realtime Database** and click **Create Database**.
2. Choose a region closest to you and start in **Locked mode**.
3. Open the **Rules** tab, replace the default JSON with the exact contents of `database.rules.json` from this repository, and click **Publish**.

These rules guarantee that:
- Only authenticated users can read active rooms.
- Only the Host can advance holes, reveal answers, score results, or modify room settings.
- Players can only write their own guess under `rooms/$code/guesses/$holeKey/$uid` while a hole is open—never overwriting another player's guess or host state.

### Step 4: Paste Your Web App Config into `config.js`
1. Go to **Project Settings** (gear icon) → **General** → **Your apps** → click the **`</>` (Web)** icon.
2. Register the app (no need to enable Firebase Hosting).
3. Copy the `firebaseConfig` object and paste it into `config.js`:

```js
window.KITSCHMAS_FIREBASE = {
  apiKey: "AIzaSy...",
  authDomain: "your-project.firebaseapp.com",
  databaseURL: "https://your-project-default-rtdb.firebaseio.com",
  projectId: "your-project",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```

4. Commit and push `config.js` to GitHub Pages. The app will automatically load Firebase JS SDK v10.12.2 (`compat`) and switch to Live Cloud Multiplayer!

---

## Tournament Rules

1. **Podium Scoring (3 · 2 · 1)**: Closest without going over takes the hole podium — **1st Place = 3 pts**, **2nd Place = 2 pts**, **3rd Place = 1 pt** (competition ranking on shared ties).
2. **Out of Bounds (OB)**: Going over the exact answer by even `0.01` puts your ball in the red OB hazard — `0 pts` and `0%` Pin Accuracy for the hole.
3. **Hole-in-One Bonus**: Guessing the exact answer lands directly in the cup with a gold **★ HIO** badge (and an optional `+1` bonus point = **4 pts total**, configurable in Lobby Settings).
4. **Top 10 White Elephant Draft & Tiebreakers**: The **Top 10 finishers** earn Picks **#1–#10** in the White Elephant gift exchange. Equal-point ties are broken automatically by **1st-Place Hole Wins → ★ Hole-in-Ones → Pin Accuracy % → Fewest OB**.
5. **All-Over & Hole Tie Calls**: If every player goes OB, the Host chooses **Nobody Wins** or **Closest Overall Podium (3/2/1)**. If players tie for 1st on a hole, the Host chooses **Share 1st Place** or launches a **Sudden-Death Tiebreaker** hole.
