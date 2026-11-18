# Webversie Bouwen & Uitrollen (MyBridge)

Naast de desktop-distributies (Linux, macOS en Windows) draait MyBridge als een volledig zelfstandige Single Page Application (SPA) voor elke moderne webbrowser (over HTTP/HTTPS).

---

## 1. Vereisten

* **Node.js** (versie 20 of hoger aanbevolen)
* **npm**

Installeer (indien nog niet gebeurd) eerst de afhankelijkheden:

```bash
npm install
```

---

## 2. Productie-build maken (`dist/`)

Draai het standaard Vite-buildcommando om de geoptimaliseerde webversie te genereren:

```bash
npm run build
```

* **Resultaat:** De volledige webapplicatie (HTML, geoptimaliseerde JS/CSS-bundels, kaarten, WASM Double Dummy Solver en ingebundelde voorbeeldsystemen) staat nu klaar in de map **`dist/`**.
* *Optioneel (typecheck + build in één keer):*
  ```bash
  npx tsc --noEmit && npm run build
  ```

---

## 3. Lokaal testen vóór uitrol

Wil je de gebouwde `dist/`-map eerst lokaal bekijken precies zoals deze op een webserver draait?

```bash
npm run preview
```

Open vervolgens de getoonde lokale URL (meestal `http://localhost:4173`) in je browser.

---

## 4. Deployen naar een webserver (HTTPS)

1. Kopieer de **volledige inhoud** van de map `dist/` naar de webroot van je server (bijv. `/var/www/mybridge/` op Nginx/Apache, of naar Vercel, Netlify, Cloudflare Pages of GitHub Pages).
2. **Belangrijk voor SPA-routing & WASM:**
   * Zorg dat je webserver onbekende subpaden terugstuurt naar `index.html` (SPA-fallback).
   * Zorg dat `.wasm`-bestanden worden geserveerd met MIME-type `application/wasm` (staat bij vrijwel alle moderne webservers standaard goed).

### Voorbeeld Nginx-configuratie (HTTPS)

```nginx
server {
    listen 443 ssl http2;
    server_name jouw-domein.nl;

    root /var/www/mybridge;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache statische assets (JS, CSS, afbeeldingen, WASM)
    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
}
```