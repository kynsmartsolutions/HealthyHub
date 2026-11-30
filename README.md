# HealthyHub

HealthyHub is a food ordering and meal-subscription platform for fresh fruit bowls, organic salads, cold-pressed juices, and goal-driven nutrition. It features a customer storefront and dedicated portals for shop owners, delivery fleet partners, and platform administrators.

---

## 🌐 Portals & Direct URLs

All four portals operate with independent authentication sessions and dedicated URLs.

| Portal | Port 5174 / 5178 | Default Port 5173 | Credentials & Access |
| :--- | :--- | :--- | :--- |
| **Customer Storefront** | `/` or `/home` | `http://localhost:5173/home` | Requires Customer Login |
| **Customer Sign In** | `/login` | `http://localhost:5173/login` | Email + Password only (Dual-panel laptop / full mobile) |
| **Customer Register** | `/register` | `http://localhost:5173/register` | Email + Password only (No OTP / Phone required) |
| **Customer Orders** | `/orders` | `http://localhost:5173/orders` | Live order timeline and GPS tracking |
| **Delivery Dashboard** | `/delivery` | `http://localhost:5173/delivery` | Widescreen laptop dashboard + Mobile View switcher |
| **Delivery Login** | `/delivery/login` | `http://localhost:5173/delivery/login` | Email + Password only (automatic role mapping) |
| **Shop Owner Dashboard** | `/shop-owner/dashboard` | `http://localhost:5173/shop-owner/dashboard` | Kitchen orders, stock, menu & payouts |
| **Shop Owner Login** | `/shop-owner/login` | `http://localhost:5173/shop-owner/login` | Kitchen partner credentials |
| **Super Admin Dashboard**| `/admin/dashboard` | `http://localhost:5173/admin/dashboard` | Platform metrics, shop KYC, rider approvals & broadcasts |
| **Super Admin Login** | `/admin/login` | `http://localhost:5173/admin/login` | `admin@healthyhub.in` / `HealthyHub@2026` |

---

## 📱💻 Responsive Mobile & Laptop Architecture

HealthyHub is engineered to provide custom-tailored user interfaces on both smartphones and laptops:

### 1. Delivery Partner Portal (`/delivery`)
- **Mobile View (`< 768px`)**:
  - 100% full-screen mobile app layout optimized for one-handed smartphone operation.
  - Sticky top status bar with dark emerald branding, cellular network indicator (`4G/5G`), real-time duty toggle (`ONLINE / OFFLINE`), SOS emergency button, and isolated Logout.
  - Thumb-friendly bottom tab navigation (`Orders`, `Live Map`, `Earnings`).
- **Laptop View (`>= 768px`)**:
  - Automatically expands up to a spacious **1280px widescreen dispatch dashboard** on modern light slate backgrounds (`#f1f5f9`), eliminating black screen borders.
  - Top navigation bar integrates tabs (`📦 Orders`, `🗺️ Live Map`, `💰 Earnings`) directly in the header.
  - Orders display in a responsive multi-column card grid (`repeat(auto-fill, minmax(360px, 1fr))`).
  - 3-column financial summary cards for daily earnings, weekly payouts, and trip metrics.
  - **Live View Switcher**: A header button (`[ 📱 Mobile View ]` / `[ 💻 Laptop View ]`) lets you test both phone and laptop views in any browser.
  - **Duty Toggle & Admin Approval**: The `ONLINE / OFFLINE` button toggles duty status smoothly in real time. Rider verification status (`Pending Admin Approval` / `Approved`) is clearly surfaced, and Admin approvals in `/admin/verifications` feature resilient direct table fallbacks.

### 2. Customer Website (`/`, `/home`, `/menu`, `/login`, `/register`)
- **Mobile View (`< 768px`)**:
  - Sticky header with brand mark, live search, and active floating cart badge.
  - Slide-out mobile navigation drawer with all links (`Home`, `Menu`, `Healthy Meals`, `Cloud Kitchens`, `Subscriptions`, `My Orders & Tracking`).
  - Mobile drawer displays customer greeting (`Hi, {name}`) and prominent touch-friendly **Logout** button.
  - Mobile login/register expands to 100% viewport width with 48px touch inputs and emerald green tab switcher (`[ Sign In ]` / `[ Create Account ]`).
- **Laptop View (`>= 1024px`)**:
  - Sticky desktop navigation bar with category quick-links, search overlay trigger, Health Profile modal trigger, and Logout button.
  - **Dual-Panel Showcase on `/login`**:
    - **Left Panel**: HealthyHub lifestyle showcase (🥗 100% Organic Superfoods, ⚡ 20-min Fast Dispatch, 🎯 Calorie & Macro Tracking, ★ 4.9/5 Rating, 10,000+ Bowls Delivered).
    - **Right Panel**: High-contrast customer authentication card.
  - Multi-column product layouts (3–4 products per row) with nutrition badges and 2-column checkout with sticky summary.

---

## 🔐 4-Role Independent Sessions

HealthyHub eliminates session collision by partitioning Supabase authentication into 4 isolated `localStorage` namespaces:

| Role | Storage Key | Supabase Client | Logout Scope |
| :--- | :--- | :--- | :--- |
| **Customer** | `healthyhub-auth-customer` | `customerSupabase` | Local only (does not log out other portals) |
| **Shop Owner** | `healthyhub-auth-shop` | `shopSupabase` | Local only (does not log out other portals) |
| **Delivery Partner** | `healthyhub-auth-delivery` | `deliverySupabase` | Local only (does not log out other portals) |
| **Super Admin** | `healthyhub-auth-admin` | `adminSupabase` | Local only (does not log out other portals) |

- **Simultaneous Login**: You can remain logged in as Customer, Shop Owner, Delivery Partner, and Super Admin at the same time in the same browser.
- **Persistent Sessions**: Page refreshes and browser restarts preserve all active sessions.
- **Isolated Sign-Out**: Clicking Logout in one portal terminates only that portal's session using `signOut({ scope: "local" })`.

---

## 🛠️ Project Setup & Commands

### Prerequisites
- Node.js 18+ (tested on Node v20/v24)
- npm or pnpm

### Installation
```bash
npm install
```

### Development Server
```bash
npm run dev
```

### Type Checking & Build Verification
```bash
# Type check TypeScript compiler
npm run typecheck

# Run automated unit and integration tests (50 tests across 23 test suites)
npm test

# Production build
npm run build
```

---

## 🔑 Default Test Credentials

| Role | Email | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@healthyhub.in` | `HealthyHub@2026` | Full platform access |
| **Delivery Partner** | `satheesh@gmail.com` | Registered password | Auto-mapped to delivery with approval tracking |
| **Customer** | `satheesh@gmail.com` | Registered password | Or create any account on `/register` |

---

## 📁 Key File Structure

- `src/App.tsx`: Central router, full-screen portal layout handler, and Customer `<PortalGuard kind="customer">` protection.
- `src/components/Navbar.tsx`: Customer navigation, responsive mobile drawer, customer greeting & isolated Logout.
- `src/components/PortalGuard.tsx`: Role-based route guard redirecting unauthenticated users to their respective login paths.
- `src/lib/portalAuth.ts`: Core authentication logic (`signInToPortal`, `signUpCustomer`, `signOutPortal`, delivery role auto-mapping).
- `src/lib/supabase.ts`: Independent 4-client Supabase configuration with dedicated storage keys.
- `src/pages/portal/PortalLogin.tsx`: Responsive authentication component supporting Customer dual-panel showcase and Partner sign-in.
- `src/pages/portal/DeliveryPortal.tsx`: Responsive Delivery Partner application with Laptop Widescreen Dashboard + Mobile View switcher.
- `src/styles/portal-login.css`: Responsive login styling for mobile and laptop.
- `src/styles/delivery-mobile.css`: Mobile and widescreen laptop dispatch styles.
- `tests/`: 50 automated tests verifying DSA algorithms, multi-role independent sessions, delivery auto-mapping, and admin broadcasts.
