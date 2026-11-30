# HealthyHub — Deployment & URL Guide

This document explains the correct URLs to run, preview, and deploy the HealthyHub application.

---

## 🌐 1. Accurate URLs Summary

### A. Local Development URL
When you start the development server with `npm run dev`:
- **Local Browser URL:** [http://localhost:5173/](http://localhost:5173/) (or [http://127.0.0.1:5173/](http://127.0.0.1:5173/))
- **Mobile / Local Network URL:** `http://<your-computer-ip>:5173/`
  *(Run `npm run dev -- --host` to expose your dev server to phones on the same Wi-Fi network)*

### B. Local Production Preview URL
When you test the production build locally with `npm run build && npm run preview`:
- **Preview Browser URL:** [http://localhost:4173/](http://localhost:4173/) (or [http://127.0.0.1:4173/](http://127.0.0.1:4173/))

### C. Live Production Deployment URL
> **Important Note on `https://healthyhub.in`:**  
> The previous `https://healthyhub.in` was only an unpurchased placeholder example domain, which results in DNS/connection errors (`ERR_NAME_NOT_RESOLVED`) if opened before purchasing and pointing a domain.
>
> When you deploy to Vercel or Netlify, your free live production URL will be:
> - **Vercel:** `https://<your-project-name>.vercel.app`
> - **Netlify:** `https://<your-site-name>.netlify.app`
> - **Custom Domain:** If you own a domain, you can connect it via your provider's DNS settings.

---

## 🚀 2. Build & Directory Configuration

HealthyHub is a unified application located at the root of the repository:

| Setting | Value |
|---|---|
| **Root / Base Directory** | `./` (Repository root — leave default) |
| **Install Command** | `npm install` |
| **Build Command** | `npm run build` |
| **Output / Publish Directory** | `dist` |
| **Development Command** | `npm run dev` |

---

## ⚙️ 3. Environment Variables (Supabase)

Configure these variables in your hosting provider's dashboard:

### Client Environment Variables
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_publishable_key
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

*Note: The database schema is defined in [`supabase/schema.sql`](supabase/schema.sql). Apply it first, then apply every file in `supabase/migrations/` in filename order in the Supabase SQL Editor or with the Supabase CLI.*

---

## ☁️ 4. Step-by-Step Platform Deployment

### Deploy to Vercel

1. Push your code to GitHub.
2. Go to [Vercel Dashboard](https://vercel.com) and click **"Add New Project"**.
3. Import your **HealthyHub** repository.
4. In the **Project Settings**:
   - **Framework Preset:** Vite
   - **Root Directory:** `./` *(leave empty/default)*
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Expand **Environment Variables** and add the `VITE_SUPABASE_*` keys.
6. Click **Deploy**.
7. Once finished, Vercel gives you your live URL: `https://<project-name>.vercel.app`.

### Deploy to Netlify

1. Go to [Netlify Dashboard](https://app.netlify.com) and click **"Add new site" → "Import an existing project"**.
2. Select your GitHub repository.
3. Configure the build settings:
   - **Base directory:** *(leave empty)*
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. For client-side routing, ensure `public/_redirects` exists with:
   ```text
   /* /index.html 200
   ```
5. Click **Deploy HealthyHub**. Netlify assigns your live URL: `https://<site-name>.netlify.app`.

### Deploy to Cloudflare Pages

1. Go to **Cloudflare Dashboard → Workers & Pages → Create Application → Pages → Connect to Git**.
2. Select repository and set:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Click **Save and Deploy**.

---

## 💻 5. Running Commands Locally

```bash
# 1. Install dependencies
npm install

# 2. Start local development server (Port 5173)
npm run dev
# Open in browser: http://localhost:5173/

# 3. Build for production and verify preview (Port 4173)
npm run build
npm run preview
# Open in browser: http://localhost:4173/
```
