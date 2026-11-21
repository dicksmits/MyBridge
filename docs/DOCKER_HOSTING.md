# MyBridge Webserver draaien met Docker (LAN / Self-Hosting)

Omdat MyBridge een client-side webapplicatie is, kan de gebouwde applicatie (`dist/`) als een lichtgewicht statische webserver (Nginx) in een Docker-container worden gedraaid. Hiermee test je op je eigen lokale netwerk (LAN) exact hoe de applicatie werkt voor web-only gebruikers, volledig gescheiden van lokale CLI-scripts en eigen toernooibestanden.

## Mapstructuur

```text
MyBridge/
├── docker/
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── nginx.conf
│   └── README.md
├── .dockerignore
└── ...
```

---

## Configuratiebestanden

### 1. `docker/nginx.conf`
Zorgt ervoor dat de statische bestanden worden geserveerd en client-side routing netjes terugvalt op `index.html`.

```nginx
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### 2. `docker/Dockerfile`
Een multi-stage build: eerst wordt de webapplicatie gebouwd met Node.js, daarna wordt uitsluitend de schone `dist/`-map gekopieerd naar een minimale Nginx-container.

```dockerfile
# Stap 1: Bouw de statische web-app
FROM node:22-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stap 2: Serveer alleen de gebouwde dist/ via Nginx
FROM nginx:alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### 3. `docker/docker-compose.yml`

```yaml
services:
  mybridge:
    build:
      context: ..
      dockerfile: docker/Dockerfile
    container_name: mybridge-web
    ports:
      - "8080:80"
    restart: unless-stopped
```

### 4. `.dockerignore` (in de project-root)
Voorkomt dat lokale geheimen, CLI-scripts en privé-toernooien worden meegenomen in de Docker build-context.

```text
node_modules
dist
.git
.env
.env.*
toernooien
scripts
docker
```

---

## Installatie & Gebruik op een LAN-host

### Eenmalig klaarzetten in de project-root
```bash
mkdir -p ~/MyBridge/docker
# Plaats Dockerfile, docker-compose.yml en nginx.conf in ~/MyBridge/docker/
# Plaats .dockerignore in ~/MyBridge/
```

### Starten of bijwerken na een `git pull`
Draai vanaf de LAN-host:
```bash
docker compose -f ~/MyBridge/docker/docker-compose.yml up -d --build
```

De applicatie is nu vanaf elk apparaat op het lokale netwerk bereikbaar via:
`http://<IP-adres-van-de-LAN-host>:8080`

### Handige beheercommando's
- **Logs bekijken:** `docker logs -f mybridge-web`
- **Container stoppen:** `docker compose -f ~/MyBridge/docker/docker-compose.yml down`

---

## Aandachtspunten voor GitHub & Sync
- **Mee-pushen naar GitHub:** De map `docker/` en `.dockerignore` bevatten uitsluitend generieke infrastructuurcode (geen API-sleutels of externe content) en kunnen veilig naar GitHub worden gepusht.
- **AI Studio synchronisatie:** Zorg ervoor dat een eventueel lokaal synchronisatiescript tussen AI Studio en Git de map `docker/` en `.dockerignore` niet overschrijft of verwijdert.