# MenuCache Web

Free, installable browser version of MenuCache. This is a static Progressive Web App (PWA), not a native iOS/Android installation package.

## GitHub Pages

In this repository, open Settings → Pages. Set Source to Deploy from a branch, select main and / (root), then Save. After deployment, visit https://haruiko.github.io/menucache-web/ .

On iPhone, open the URL in Safari → Share → Add to Home Screen → Open as Web App (if shown). Android browsers may provide an Install app option.

Menus refresh from https://raw.githubusercontent.com/Haruiko/menucache-data/main/catalog.json on startup and when using Refresh menus. For restaurant additions, prices or new dishes compatible with the current schema, only the public data repository needs an update. No build or account needed. GitHub may cache the online catalog. The bundled catalog is a fallback for new installations; the last valid online catalog is stored locally. A service worker caches the app shell after a successful online visit. Image links need connectivity and may fail. Personal prices are saved to this browser's local storage, separate from the native app. Orders are in memory only and not transmitted. Confirm dine-in availability and prices.

## Development

No build process or third-party runtime dependencies. Serve the repository root via a local web server (for example, python -m http.server 8080), then open http://localhost:8080. Do not open index.html directly from the filesystem. Keep the schema and shared utilities in lib/ consistent with the native app; bump the service worker cache version whenever deploying updated web assets. Do not commit private data or credentials. The native app remains in its private repository.

## Shared orders (Firebase Spark)

The web app uses Firebase anonymous authentication and Realtime Database (Singapore) only when joining or creating a shared order. The public client configuration identifies MenuCache; it does not authorize access on its own. Only the owner and one invited anonymous user can read or edit a room. An invitation is a random 128-bit room identifier: share it privately. The owner can delete the room to revoke access; guest can leave locally and rejoin from the same browser identity. Clear browser data/uninstalling can lose the anonymous identity, so the owner may need a new room. Users can still build solo orders without Firebase.

In the MenuCache Firebase console, enable Anonymous sign-in and create the database in locked mode, then open Realtime Database > Rules and publish the **entire contents of database.rules.json**. Never use public test rules. SDK is loaded on demand from Google's Firebase CDN. Shared transactions use published price estimates while personal edits remain on-device. Shared notes must be saved with their Save buttons. Shared editing requires connectivity; changes are confirmed by Firebase before success is shown. End the shared order when done to delete shared data. MenuCache does not send orders to restaurants.

### QR invitations

On the host phone, select Create shared order, then Invite partner to show a private QR code. On the partner phone, choose Join shared order and grant camera permission. Scanning a MenuCache invitation joins the shared room. The link can still be copied or entered manually if camera access is unavailable. Camera frames and QR generation stay on the device; no external QR service receives an invitation. Camera access requires HTTPS and browser permission. The camera stops on close, successful scan, or backgrounding. QR functionality uses vendored qrcode-generator 1.4.4 (MIT, Kazuhiko Arase) and jsQR 1.4.0 (Apache-2.0), minified and adapted as ES modules; notices are in vendor/.
