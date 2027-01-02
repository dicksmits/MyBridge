## Eigen backend koppelen (Worker URL)

MyBridge gebruikt één centrale variabele voor de netwerk-backend (`MyBridge-tables`): `VITE_TABLES_WORKER_URL`. De resolutie staat centraal in `src/config/network.ts` en volgt deze voorrangsorde:

1. Query-parameter `?worker=https://...` (handig voor snelle tests).
2. Opgeslagen override in de browser (`localStorage`-key `mybridge_tables_worker_url`).
3. Build-time variabele `VITE_TABLES_WORKER_URL` (lokaal via `.env.local`, in GitHub Actions via een repository variable).
4. De vaste default (`DEFAULT_TABLES_WORKER_URL`) in `src/config/network.ts`.

### Lokaal ontwikkelen
Maak een `.env.local` aan in de root van het project (deze blijft in `.gitignore`):

```env
VITE_TABLES_WORKER_URL="https://jouw-worker.<subdomein>.workers.dev"
```

### Eigen fork op GitHub Pages / desktop builds
1. Ga in je GitHub-repository naar **Settings → Secrets and variables → Actions → Variables**.
2. Maak een nieuwe repository variable aan:
   * **Name:** `VITE_TABLES_WORKER_URL`
   * **Value:** jouw publieke Worker-URL (bijv. `https://mybridge-tables.<jouw-naam>.workers.dev`)
3. Draai de workflow voor GitHub Pages (`pages.yaml`) of een release build (`release.yaml`) opnieuw.
4. *(Optioneel)* Pas `DEFAULT_TABLES_WORKER_URL` in `src/config/network.ts` aan als je fork ook zonder build-variabele naar jouw eigen Worker moet wijzen.

> Zet geheime sleutels (zoals `ADMIN_KEY`) nooit in de frontend-repo of in GitHub Pages variables.  
> Voor het opzetten van de backend zelf, zie de `README.md` in de `MyBridge-tables`-repository.