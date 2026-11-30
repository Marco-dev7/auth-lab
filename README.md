
# Auth Lab — Full Stack Authentication Service

Applicazione full stack per la gestione dell'autenticazione degli utenti, sviluppata con Angular, Node.js, TypeScript, Prisma e PostgreSQL.

Il progetto è containerizzato con Docker Compose.

## Tecnologie utilizzate

### Frontend
- Angular con standalone components
- Signals e Signal Forms
- Functional Auth Guard
- Functional HTTP Interceptor
- Nginx come web server e reverse proxy

### Backend
- Node.js e TypeScript
- Express
- JWT access token
- Refresh token con rotazione
- bcrypt per l'hashing delle password
- Prisma ORM

### Database e infrastruttura
- PostgreSQL 17
- Docker e Docker Compose
- Volume persistente PostgreSQL
- Migration Prisma automatiche all'avvio del backend

## Funzionalità

- Registrazione degli utenti
- Login con email e password
- Validazione dei form
- Verifica asincrona della disponibilità dell'email
- Dashboard protetta
- Access token JWT conservato in memoria
- Refresh token conservato in cookie HttpOnly
- Rinnovo automatico dell'access token
- Ripristino della sessione dopo il refresh della pagina
- Logout
- Visualizzazione delle sessioni attive
- Revoca delle singole sessioni
- Logout da tutti i dispositivi
- Refresh token rotation
- Controllo server-side delle sessioni revocate

## Requisiti

Per avviare l'intera applicazione sono necessari:

- Docker
- Docker Compose

Non è necessario installare manualmente Node.js, Angular o PostgreSQL se si utilizza Docker Compose.

## Avvio con Docker Compose

### 1. Clonare il repository

```bash
git clone <URL_DEL_REPOSITORY>
cd auth-lab
```

Sostituire `<URL_DEL_REPOSITORY>` con l'indirizzo GitHub del progetto.

### 2. Configurare le variabili d'ambiente

Nella cartella principale, copiare `.env.example` in `.env`.

Nella cartella `backend`, copiare `backend/.env.example` in `backend/.env`.

Su PowerShell:

```powershell
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
```

Aprire entrambi i file `.env` e sostituire i valori di esempio con valori appropriati.

In particolare:

- Impostare `POSTGRES_PASSWORD` nel file `.env` principale.
- Utilizzare la stessa password nella `DATABASE_URL` del file `backend/.env`.
- Impostare due segreti JWT robusti e differenti in `backend/.env`.

Quando il backend viene eseguito con Docker Compose, la `DATABASE_URL` viene configurata automaticamente per utilizzare il servizio PostgreSQL interno `postgres:5432`.

Non pubblicare i file `.env` contenenti credenziali reali.

### 3. Avviare l'applicazione

Dalla cartella principale:

```bash
docker compose up --build -d
```

Docker Compose avvierà PostgreSQL, il backend e il frontend.

Il backend eseguirà automaticamente le migration Prisma disponibili prima di avviare il server.

### 4. Aprire l'applicazione

- Frontend: http://localhost:4201
- Login: http://localhost:4201/login
- Registrazione: http://localhost:4201/register
- Backend healthcheck: http://localhost:3002/health
- Database healthcheck: http://localhost:3002/db-health

Per utilizzare l'applicazione, registrare un nuovo utente dalla pagina di registrazione e successivamente effettuare il login.

## Comandi utili

Visualizzare lo stato dei container:

```bash
docker compose ps
```

Visualizzare i log:

```bash
docker compose logs
```

Arrestare i container:

```bash
docker compose down
```

Il volume PostgreSQL è persistente: i dati rimangono disponibili dopo il normale arresto e riavvio dei container.

**Attenzione:** `docker compose down -v` elimina anche i volumi e può comportare la perdita dei dati del database.

## Sicurezza

- Le password vengono salvate come hash bcrypt.
- Gli access token sono JWT a durata breve.
- I refresh token sono conservati in cookie HttpOnly.
- Nel database viene memorizzato l'hash del refresh token.
- La rotazione invalida il refresh token precedente.
- Le sessioni possono essere revocate lato server.
- Le API protette verificano il JWT e lo stato della sessione.

La configurazione Docker Compose fornita è destinata allo sviluppo e alla valutazione in ambiente locale. Per una distribuzione pubblica sono necessari ulteriori accorgimenti, tra cui HTTPS, cookie Secure e una configurazione appropriata di sicurezza e rete.