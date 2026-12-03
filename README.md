# NZ Auto - Warehouse Management System

A modern dashboard for car body parts warehouse management, built with React, TypeScript, Tailwind CSS, Framer Motion, and Shadcn UI components.

## Features

- **Modern UI Design**: Clean and intuitive interface built with Tailwind CSS and Shadcn UI
- **Responsive Layout**: Fully responsive design that works on all devices
- **Dark/Light Mode**: Toggle between dark and light themes
- **Animated Components**: Smooth animations powered by Framer Motion
- **Interactive Dashboard**: Real-time stats and data visualization
- **Collapsible Sidebar**: Expandable/collapsible sidebar for better space management

## Technology Stack

- **React**: Frontend library for building user interfaces
- **TypeScript**: Type-safe JavaScript
- **Vite**: Fast development build tool
- **Tailwind CSS**: Utility-first CSS framework
- **Framer Motion**: Animation library
- **Shadcn UI**: High-quality React components
- **Radix UI**: Unstyled, accessible UI components
- **Lucide Icons**: Beautiful icon set

## Getting Started

### Prerequisites

- Node.js 16+ and npm

### Installation

1. Clone the repository

```bash
git clone https://github.com/yourusername/nz-auto-wms.git
cd nz-auto-wms
```

2. Install dependencies

```bash
npm install
```

3. Start the development server

```bash
npm run dev
```

4. Build for production

```bash
npm run build
```

## Running with Docker

The app ships with a multi-stage `Dockerfile` (`deps` → `dev` / `build` → `production`
served by nginx) plus two Compose files.

> **Important:** Vite inlines every `VITE_*` variable into the bundle at **build time**.
> Changing `VITE_API_URL`, `VITE_PUSHER_KEY`, etc. requires rebuilding the image
> (`docker compose up -d --build`). They are passed as Docker build args read from `.env`.

### Prerequisites

- Docker Engine 24+ with the Compose plugin (BuildKit enabled, used for npm caching)

### Production image

```bash
# 1. Provide the build-time configuration (never baked in from a file in the repo)
cp .env.example .env
# ...edit .env: VITE_API_URL, VITE_PUSHER_KEY, VITE_PUSHER_CLUSTER, FRONTEND_PORT

# 2. Build and start
docker compose up -d --build

# 3. Open the app
#    http://localhost:8080   (override with FRONTEND_PORT)
```

| Command | Purpose |
| --- | --- |
| `npm run docker:up` | Build the production image and start it detached |
| `npm run docker:down` | Stop and remove the container/network |
| `npm run docker:dev` | Start the hot-reloading dev container on :5173 |
| `docker compose logs -f frontend` | Follow nginx access/error logs |
| `docker compose ps` | Check container + health status (`/healthz`) |

Equivalent plain-Docker usage:

```bash
docker build -t wms-frontend:latest \
  --build-arg VITE_API_URL=https://api.example.com/v1 \
  --build-arg VITE_PUSHER_KEY=your-key \
  --build-arg VITE_PUSHER_CLUSTER=us2 .
docker run --rm -p 8080:80 wms-frontend:latest
```

### Development image (hot reload)

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
# -> http://localhost:5173
```

The source tree is bind-mounted into the container, `node_modules` is kept in a
container-side volume, and `CHOKIDAR_USEPOLLING` is enabled so HMR works reliably
on Windows/macOS bind mounts.

### Image details

- **Build stage:** `node:24-alpine`, `npm ci` from `package-lock.json`, then `npm run build`
  (`tsc -b && vite build` — fails the build on any type error).
- **Runtime stage:** `nginx:alpine`, static files only, no Node runtime in the final image.
- **Routing:** `docker/nginx/default.conf` implements the SPA fallback
  (`try_files $uri $uri/ /index.html`) required by `createBrowserRouter`, so deep links
  such as `/customers/42` survive a hard refresh.
- **Caching:** hashed files under `/assets/` are cached for 1 year (immutable), other
  images/fonts for 7 days, `index.html` is sent with `Cache-Control: no-cache`.
- **Hardening:** gzip for text assets, `server_tokens off`, `X-Content-Type-Options`,
  `X-Frame-Options`, `Referrer-Policy` and `Permissions-Policy` headers, plus a
  `/healthz` endpoint wired to the Compose healthcheck.
- **Secrets:** `.dockerignore` excludes `.env`/`.env.*`, so credentials only enter the
  image through explicit build args.

## Project Structure

```
/src
  /assets            # Static assets
  /components        # Reusable components
    /dashboard       # Dashboard-specific components
    /layout          # Layout components (sidebar, navbar)
    /theme           # Theme components and provider
    /ui              # UI components from shadcn
  /lib               # Utility functions and helpers
```

## Roadmap

- Inventory Management
- Order Processing
- Supplier Management
- Customer Management
- Reporting
- User Authentication
- Role-based Access Control

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- [Shadcn UI](https://ui.shadcn.com/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/)
- [Radix UI](https://www.radix-ui.com/)
- [Lucide Icons](https://lucide.dev/)
