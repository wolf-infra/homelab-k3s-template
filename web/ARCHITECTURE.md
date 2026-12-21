# Architecture Guide

This document describes the code organization rules, from the template this app is built on.
This app is a static page: one feature (`configurator`), no backend, no router, no auth.
We use a **Feature-First** approach — code is grouped by business domain, not by technical type.

---

## Folder Overview

All source code lives in `src/app/`, divided into three pillars:

```text
src/app/
├── core/             # Singletons — loaded once at startup
├── shared/           # Reusable building blocks — used across features
└── features/         # Business domains — the meat of the application
```

---

## 1. Core (`src/app/core/`)

Contains elements that are **unique and global** — instantiated once, never re-imported by features.

```text
core/                 # empty for now: no auth, guards, interceptors or global layout
```

**Golden rule:** `core/` is only imported by `app.component.ts` or `app.config.ts`. Features and shared never import core.

---

## 2. Shared (`src/app/shared/`)

Contains elements **reused by more than one feature**.

```text
shared/
└── components/seg/   # ui-seg: the segmented control
```

**Golden rule:** Components here are dumb — they receive data via `@Input()` and emit actions via `@Output()`. They never call services or inject `HttpClient`.

---

## 3. Features (`src/app/features/`)

Each folder is a self-contained business domain.

```text
features/
└── configurator/
    ├── models/       # rack.ts (pure model), scad.ts (worker messages)
    ├── services/     # RackStore (state), OpenscadService + worker, ViewerService (three.js)
    ├── components/   # stack, inspector, options, picker, parts, issue-list
    └── pages/        # configurator-page: layout, toolbar, keys
```

**Deviation:** the configurator's panels inject `RackStore`, which the page provides
(`providers: [RackStore, ViewerService]`), instead of taking everything through inputs and
outputs: the inspector alone would need a dozen outputs. Shared components (`ui-seg`) stay dumb.

### Pages vs Components

|                    | Pages (Smart) | Components (Dumb) |
| :----------------- | :------------ | :---------------- |
| Calls services     | Yes           | No                |
| Reads route params | Yes           | No                |
| Receives data      | From services | Via `@Input()`    |
| Emits events       | Navigates     | Via `@Output()`   |

---

## Data Flow

```
RackStore.state (signal) ──computed──▶ issues, parts, panels
        ▲                                   │
        │ update(fn): clone → normalize → save ?c= link → undo snapshot → render (400 ms)
        │                                   ▼
   components                    OpenscadService → openscad.worker.ts (OpenSCAD wasm)
                                            │ STL per group
                                            ▼
                                     ViewerService (three.js)
```

## Theming

Design tokens live in `src/styles/_tokens.scss` (the site's palette, light and dark); `styles.scss`
emits them as CSS custom properties, dark when the system asks for it (`prefers-color-scheme`, or
`data-theme` on `<html>`). Material's theme follows the same scheme. The site's classes are in
`src/styles/_site.scss`, global, until the new identity replaces them.

---

## Conventions

### File naming

Follow Angular 21's style guide — no type suffixes in filenames. The class name and the folder provide enough context.

| Artifact          | File                   | Class                      |
| :---------------- | :--------------------- | :------------------------- |
| Component         | `user-profile.ts`      | `UserProfileComponent`     |
| Service           | `auth.ts`              | `AuthService`              |
| Directive         | `text-color.ts`        | `TextColorDirective`       |
| Guard             | `auth.ts`              | `authGuard`                |
| Interceptor       | `auth.ts`              | `authInterceptor`          |
| Model / interface | `auth.ts`              | `AuthUser`, `AuthResponse` |
| Test              | `user-profile.spec.ts` | —                          |

See [ADR-0010](./docs/adr/0010-file-naming-conventions.md) for the full reasoning.

### Class member ordering

Order class members as follows (enforced by `@typescript-eslint/member-ordering`):

1. **Private fields** — `private readonly api = inject(ApiService)`
2. **Protected fields**
3. **Public fields** — `@Input()`, `@Output()`, `viewChild()`, `readonly count = signal(0)`
4. **Constructor** (only when DI via constructor is needed)
5. **Public methods** (includes lifecycle hooks — `ngOnInit`, `ngOnDestroy`)
6. **Protected methods**
7. **Private methods**

---

## FAQ

| Question                            | Answer                                       | Example          |
| :---------------------------------- | :------------------------------------------- | :--------------- |
| New full page                       | `features/{name}/pages/`                     | Profile page     |
| Small UI piece for one feature      | `features/{name}/components/`                | Avatar card      |
| UI piece used everywhere            | `shared/components/`                         | Loading spinner  |
| Data type used by multiple features | `shared/models/`                             | `User` interface |
| Data type scoped to one feature     | `features/{name}/models/`                    | `AnnonceDetails` |
| Global navigation                   | `core/layout/`                               | Header           |
| HTTP call + state                   | `features/{name}/services/` via `ApiService` | `getProfile()`   |
| Guard for a specific feature route  | `features/{name}/guards/`                    | `PostOwnerGuard` |
| Global auth guard                   | `core/guards/`                               | `AuthGuard`      |
