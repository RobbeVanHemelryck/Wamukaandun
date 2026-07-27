# Wamukaandun

A mobile-first personal wardrobe and outfit inventory. Wamukaandun is a normal
standalone Next.js application: it has no ChatGPT integration, cloud bindings,
managed database, or hosting configuration.

## Requirements

- Node.js 22 or newer
- npm

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:4000](http://localhost:4000).

For a production build:

```bash
npm run build
npm start
```

## Data

Application data lives in:

- `/config/users.json`
- `/config/clothes.json`
- `/config/outfits.json`
- `/config/uploads/` for profile, clothing, and outfit photos

Back up the entire `/config` directory to preserve the wardrobe.

## Docker

Build and run:

```bash
docker build -t wamukaandun .
docker run --name wamukaandun -p 4000:4000 -v wamukaandun-data:/config wamukaandun
```

The named volume keeps JSON data and uploaded photos across container updates.

## Checks

```bash
npm run lint
npm run build
```
