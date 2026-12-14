# University Registration System — Frontend

Web application for the **University Online Admission & Registration System**, built with **Vue 3**, **TypeScript**, **Tailwind CSS v4**, and **Vite**. Supports **English & Khmer** (`en` / `km`) localization and connects to the Laravel REST API (`University_RegistrationApi`).

---

## Portals & Features

### 1. Student Portal (`/apply`)
* **Authentication:** Email/password registration & login, Google OAuth, and 6-digit OTP password reset.
* **Multi-Step Admission Application:** Personal & family information, academic background (BacII), faculty/major & study-mode selection, supporting document uploads, and application declaration/submission.
* **Multiple Major Applications:** Apply to multiple majors in the same academic year with automatic reuse of personal info, academic background, and valid supporting documents.
* **Dynamic Bakong KHQR Payment:** Generates live USD/KHR EMVCo QR codes (`qrcode`), live payment status verification, PNG download, or payment slip upload fallback.
* **Status, Exam & Support:** Real-time application timeline & officer correction feedback, entrance exam schedule/admission card & published scores, portal notifications, profile/avatar management, and student support tickets.

### 2. Admissions Officer / Staff Portal (`/officer-*`)
* **Officer Dashboard (`/officer-dashboard`):** Live KPI metrics, status distribution chart, 6-month submission trends, major breakdown, and recent activity feed (automatically scoped to the officer's assigned faculty when applicable).
* **Application Queue & Dossier Review (`/officer-applications`, `/officer-application-detail`):** Filter by status, payment status, major, and academic year; search, sort, CSV export, secure document preview/verification, correction requests, and approval/rejection.
* **Admission Decisions (`/officer-decisions`):** Dedicated card-based approval/rejection workspace that issues official exam codes and schedules exam seats on approval.
* **Entrance Examinations & Scoring (`/officer-examinations`):** Schedule exams, assign seats, search & paginate candidate rosters, record subject scores, and publish official results.
* **Support Desk & Notifications (`/officer-support`, `/officer-notifications`):** Respond to student support tickets and manage notifications.

### 3. System Administrator Panel (`/admin`)
* Manage faculties & majors catalog, staff/student user accounts, university reports & analytics, intake/Bakong system settings, and audit logs.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Vue 3 (`^3.5`) + `<script setup>` + TypeScript |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Build Tool | Vite 8 (`vue-tsc` for type checking) |
| QR Generation | `qrcode` (client-side rendering of Bakong KHQR payloads) |
| Localization | Custom lightweight English / Khmer i18n (`src/i18n/`) |
| Motion System | `transitions.dev` namespaced CSS (`.t-*`) + Vue transition components |

---

## Prerequisites

* **Node.js:** `^22.18.0` or `>=24.12.0`
* **Backend API:** Running Laravel API (`University_RegistrationApi`), default `http://localhost:8000/api/v1`

---

## Getting Started

1. **Install dependencies:**
   ```sh
   npm install
   ```

2. **Configure environment variables:**
   Create or update `.env` in `frontend/`:
   ```env
   VITE_API_BASE_URL=http://localhost:8000/api/v1
   ```

3. **Start the development server:**
   ```sh
   npm run dev
   ```

4. **Type-check and build for production:**
   ```sh
   npm run build
   ```

---

## Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start Vite dev server with HMR |
| `npm run type-check` | Run `vue-tsc --build` TypeScript checks |
| `npm run build-only` | Run Vite production build without type checking |
| `npm run build` | Run `type-check` and `build-only` in parallel |
| `npm run preview` | Preview the production `dist/` bundle locally |

---

## Project Structure

```text
src/
├── assets/
│   ├── main.css                  # Tailwind v4 theme tokens & transition imports
│   └── transitions/              # Namespaced .t-* CSS modules (transitions.dev)
├── components/
│   ├── admin/                    # Admin Panel sections & modals
│   ├── common/                   # Reusable UI & motion wrappers (SkeletonReveal, NumberPopIn, ModalTransition, SlidingTabs, AccordionPanel, CheckboxCheck, etc.)
│   ├── dashboard/                # Shared footer & dashboard pieces
│   ├── help-support/             # FAQ & support ticket components
│   ├── layout/                   # Language switcher & mobile headers
│   ├── my-profile/               # Profile, contact & security cards
│   ├── notifications/            # Notification list, filters & detail modal
│   ├── officer-dashboard/        # Officer layout, sidebar, top nav & document preview
│   └── payment/                  # Bakong KHQR dynamic payment card
├── data/                         # Static UI config & navigation metadata
├── i18n/                         # English & Khmer translation dictionaries
├── router/                       # Lightweight history router with role guards & async view chunks
├── services/                     # Typed fetch API client & domain service modules
├── stores/                       # Reactive auth & officer portal state
├── types/                        # Shared TypeScript domain interfaces
└── views/                        # Page views (Student, Officer, Admin, Auth)
```

---

## Performance & Motion Architecture

### API Request Optimizations
* **In-flight deduplication & TTL caching:** Semi-static catalog endpoints (`faculties`, `majors`) and the officer dashboard share active promises and short TTL caches to eliminate duplicate mount requests.
* **Request cancellation (`AbortController`):** Search and filter inputs abort stale in-flight requests cleanly via `apiRequest()` and `isAbortError()`.
* **Lean paginated queries:** Examination rosters paginate via `GET /admin/examinations/{id}/assignments`, and officer list views pass `include_summary=0` on filter/page updates after initial summary load.

### Motion Components (`src/assets/transitions/` & `src/components/common/`)
All transitions expose CSS custom property motion tokens on `:root` (overridable per component) and honor `@media (prefers-reduced-motion: reduce)`:
* `SkeletonReveal` (`skeleton-loader-and-reveal.css`) — Pulsing skeleton with cross-blur content reveal (`swap` and zero-CLS `stack` modes)
* `NumberPopIn` (`number-pop-in.css`) — Staggered numeric entrance for KPIs & amounts
* `ModalTransition` (`modal-open-close.css`) — Dialog enter/exit animation
* `SlidingTabs` (`tabs-sliding.css`) — Animated active tab indicator
* `AccordionPanel` (`accordion.css`) — Pure CSS `0fr → 1fr` grid expand/collapse
* `CheckboxCheck` (`checkbox-check.css`) — Tactile box pop + SVG stroke draw
* `MenuDropdownTransition` (`menu-dropdown.css`) & `NotificationBadge` (`notification-badge.css`)
