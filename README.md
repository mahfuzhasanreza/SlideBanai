<div align="center">

# SlideBanai

**An AI-powered presentation builder and coach.**

Draft slides with AI, edit and design them, turn existing notes into slides with OCR, and practise your delivery with an AI coach, all in one app.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-slidebanai--d4210.web.app-8b5cf6?style=for-the-badge)](https://slidebanai-d4210.web.app)
![Champion](https://img.shields.io/badge/%F0%9F%8F%86%20Champion-UIU%20CSE%20Project%20Show%2C%20Spring%202025-f59e0b?style=for-the-badge)

![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI%20GPT--4o-412991?logo=openai&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?logo=firebase&logoColor=black)

<img src="docs/screenshots/cover.png" alt="SlideBanai" width="100%" />

</div>

---

## Table of Contents

- [About](#about)
- [Features](#features)
- [Screenshots](#screenshots)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Repository Structure](#repository-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Deploy to Vercel](#deploy-to-vercel)
- [API Overview](#api-overview)
- [Team](#team)
- [Acknowledgements](#acknowledgements)

## About

Making a good presentation takes hours. You write the content, design the slides, and then practise the delivery, usually with a different tool for each step.

**SlideBanai** puts those steps in one app:

1. **Write.** Describe a topic and AI drafts the slides, or upload existing notes and let OCR and AI turn them into slides.
2. **Design.** Edit the slides in the built-in editor, or send them to Canva to design them there.
3. **Practise.** Rehearse with the Presentation Coach and get AI feedback and scores on your delivery.

SlideBanai won **Champion** at the **UIU CSE Project Show, Spring 2025**.

## Features

| Feature | Description |
| --- | --- |
| **AI slide generation** | Enter a topic and get a draft presentation generated with OpenAI GPT-4o. |
| **Slide editor** | Add text, images, and shapes, then apply themes and transitions. Present mode is built in. |
| **Notes to slides (OCR)** | Upload a PDF, Word (`.docx`), PowerPoint (`.pptx`), or image file. The text is extracted with OCR and summarised into slides. |
| **Canva integration** | Create a presentation in Canva from slide titles and content, or browse Canva templates. |
| **Presentation Coach** | Practise a talk and get AI feedback and scores on content coverage, pace, clarity, and eye contact. |
| **Collaboration** | Share presentations with collaborators and see them under *Shared with me*. |
| **Credits and subscriptions** | Free plan with credits, plus a Pro plan with more downloads and AI features. |
| **Export** | Download generated slides as a PowerPoint (`.pptx`) file. |
| **Authentication** | Google sign-in with Firebase Auth, plus email and password accounts. |

## Screenshots

| Slide editor | Create with Canva |
| :---: | :---: |
| <img src="docs/screenshots/desktop-1.png" alt="Slide editor" /> | <img src="docs/screenshots/desktop-2.png" alt="Create with Canva" /> |
| **Subscription and credits** | **Notes to slides (OCR)** |
| <img src="docs/screenshots/desktop-3.png" alt="Subscription and credits" /> | <img src="docs/screenshots/desktop-4.png" alt="OCR upload" /> |

<p align="center">
  <img src="docs/screenshots/mobile.png" alt="SlideBanai on mobile" width="80%" />
  <br />
  <em>On mobile: subscription and credits, creating a presentation in Canva, and the Presentation Coach.</em>
</p>

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix UI), TanStack Query, React Hook Form, Zod, Framer Motion, Wouter |
| **Backend** | Node.js, Express, Passport (session-based auth), express-session |
| **AI and documents** | OpenAI GPT-4o, Tesseract.js (OCR), Mammoth (Word), pdf-parse, officegen (PowerPoint export) |
| **Auth and hosting** | Firebase Authentication (Google sign-in), Firebase Hosting / Vercel |
| **Integrations** | Canva API |

## Architecture

SlideBanai is a React single-page app backed by an Express API. The client signs users in with Firebase and calls the API, which talks to OpenAI, reads uploaded documents, and connects to Canva.

```mermaid
flowchart TB
    client["React client<br/>(React + TypeScript)"]
    auth["Firebase Auth<br/>(Google sign-in)"]
    api["Express API<br/>(Node.js)"]
    openai["OpenAI<br/>(GPT-4o)"]
    ocr["Document reading<br/>(Tesseract.js + Mammoth)"]
    canva["Canva API"]

    client -- "Google sign-in" --> auth
    client -- "REST (JSON)" --> api
    api -- "Generate and analyse" --> openai
    api -- "Extract text" --> ocr
    api -- "Create designs" --> canva
```

- **React client:** dashboard, presentations list, slide editor, Presentation Coach, OCR upload, Canva, and subscription pages. Routes are protected, so signed-out users are sent to the sign-in page.
- **Express API:** accounts, presentations, slides, collaborators, coach sessions, and credits. It also hosts the AI, OCR, and Canva endpoints and exports slides as `.pptx`.
- **OpenAI (GPT-4o):** generates draft slides, scores practice sessions, and summarises text extracted by OCR.
- **Document reading:** pulls text out of PDFs, Word and PowerPoint files, and images so it can become slides.
- **Canva:** creates presentations from slide titles and content, and lists templates.

## Repository Structure

```text
SlideBanai/
├── shared/
│   └── schema.ts                  # Shared data types + Zod schemas (client and server)
├── slide-banai-client/            # React + TypeScript web app
│   ├── package.json               # Client dependencies and scripts
│   ├── vite.config.ts             # Vite config (aliases @ and @shared, /api dev proxy)
│   ├── tailwind.config.ts         # Tailwind + shadcn/ui theme
│   ├── index.html                 # HTML entry
│   ├── vercel.json                # Vercel build + SPA routing
│   ├── .env.example               # Client environment variables
│   ├── App.tsx                    # Routes (Wouter) and providers
│   ├── main.tsx                   # Entry point
│   ├── pages/                     # Dashboard, editor, coach, OCR, Canva, subscription, auth
│   ├── components/                # App components
│   │   ├── coach/                 # Presentation Coach: setup, session, recorder, results
│   │   ├── editor/                # Slide canvas, slide list, editor toolbar
│   │   ├── canva/                 # Canva integration and template list
│   │   ├── auth/                  # Google sign-in button
│   │   └── ui/                    # shadcn/ui components
│   ├── hooks/                     # use-auth, use-toast, use-mobile
│   ├── lib/                       # Firebase setup, query client, protected route
│   ├── services/                  # Auth, Coach and Canva API clients
│   └── SlideBanaiLandingPage/     # Standalone marketing landing page (Vite + React)
├── slide-banai-server/            # Express API
│   ├── index.ts                   # Server entry point
│   ├── auth.ts                    # Passport sessions, register/login, Google auth
│   ├── openai.ts                  # GPT-4o prompts (slides, coach, summaries)
│   ├── ocr.ts                     # Document text extraction and .pptx export
│   ├── canva.ts                   # Canva API integration
│   ├── storage.ts                 # Storage layer (in-memory)
│   ├── routes/ Controller/ services/ middlewares/ models/
│   └── types/                     # Type declarations for officegen and pdf-parse
├── slide-banai-ai-ml/             # AI/ML workstream
├── slide-banai-design/            # Design workstream
└── docs/screenshots/              # Images used in this README
```

## Getting Started

### Try it online

The quickest way to see SlideBanai is the live app:

**[slidebanai-d4210.web.app](https://slidebanai-d4210.web.app)**

1. Sign in with Google, or create an account.
2. Click **+ New Presentation** and generate slides from a topic, start from a template, or upload your notes.
3. Edit the slides in the editor or open them in Canva.
4. Open **Presentation Coach** to practise and get feedback.

### Run the landing page locally

The marketing landing page is a self-contained Vite project:

```bash
git clone https://github.com/mahfuzhasanreza/SlideBanai.git
cd SlideBanai/slide-banai-client/SlideBanaiLandingPage
npm install
npm run dev
```

Then open the URL that Vite prints (usually `http://localhost:5173`).

### Run the web app (client) locally

```bash
git clone https://github.com/mahfuzhasanreza/SlideBanai.git
cd SlideBanai/slide-banai-client
npm install
npm run dev          # http://localhost:5173
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server. `/api/*` is proxied to `http://localhost:5000` (change with `VITE_DEV_API_URL`). |
| `npm run build` | Build the production site into `slide-banai-client/dist`. |
| `npm run preview` | Serve the production build locally. |
| `npm run check` | Type-check with TypeScript. |

**Prerequisites:** Node.js 18 or later and npm.

#### How it works without a backend

The client works on its own, the same way the live site does:

- **Sign-in** uses Firebase Authentication directly (Google, or email and password). No server is needed.
- **Demo mode:** if a production build has no `VITE_API_URL`, API calls don't reach a server. Pages that support it show sample data instead, such as a sample presentation and sample coach sessions. The Presentation Coach still records video and shows a live speech transcript in Chrome and Edge. AI generation, OCR and Canva need the backend.
- **Full mode:** set `VITE_API_URL` to the URL of a running SlideBanai API, and every `/api/...` call goes there.

> [!NOTE]
> The Express API in `slide-banai-server/` doesn't have its own `package.json` yet, and it keeps data in memory (`MemStorage`), so data resets when it restarts. Host it separately (for example on Render or Railway), then point `VITE_API_URL` at it.

## Environment Variables

Create a `.env` file and set these values. Never commit real keys.

```env
# Server
OPENAI_API_KEY=your_openai_api_key
SESSION_SECRET=a_long_random_string
CANVA_API_KEY=your_canva_api_key
CANVA_APP_ID=your_canva_app_id

# Client: slide-banai-client/.env (Vite exposes only VITE_-prefixed variables)
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_PROJECT_ID=your_firebase_project_id
VITE_FIREBASE_APP_ID=your_firebase_app_id
VITE_API_URL=https://your-api.example.com   # optional
```

| Variable | Used by | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | Server | Slide generation, coach feedback, and summaries |
| `SESSION_SECRET` | Server | Signs session cookies |
| `CANVA_API_KEY`, `CANVA_APP_ID` | Server | Canva integration |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Client | Firebase Auth. Optional: if unset, the client uses the existing `slidebanai-d4210` project, like the live site. |
| `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client | Optional Firebase overrides |
| `VITE_API_URL` | Client | Optional. Base URL of the backend API. Leave it empty for demo mode. |
| `VITE_DEV_API_URL` | Client (dev only) | Where `npm run dev` proxies `/api` (default `http://localhost:5000`) |

Copy `slide-banai-client/.env.example` to `slide-banai-client/.env` to get started.

## Deploy to Vercel

The client is a static Vite single-page app, so Vercel hosts it with no server code. `slide-banai-client/vercel.json` already sets the build command, the output folder and SPA routing, so links like `/coach` work when the page is refreshed.

### Option A: Vercel dashboard

1. Push this repository to GitHub.
2. In Vercel, click **Add New… → Project** and import the `SlideBanai` repository.
3. Set **Root Directory** to `slide-banai-client`.
   - Keep **"Include files outside of the Root Directory in the Build Step"** turned on (it's on by default). The client imports `../shared/schema.ts`.
4. Framework preset: **Vite** (detected automatically). Build command `npm run build`, output directory `dist`.
5. *(Optional)* Under **Environment Variables**, add `VITE_FIREBASE_*` for your own Firebase project and `VITE_API_URL` for your backend.
6. Click **Deploy**. You get a URL like `https://slidebanai.vercel.app`.

### Option B: Vercel CLI

```bash
npm i -g vercel
cd SlideBanai/slide-banai-client
vercel login
vercel            # first run: link/create the project, accept the detected Vite settings
vercel --prod     # deploy to production
```

Add environment variables with `vercel env add VITE_API_URL production`, then redeploy.

### After deploying: allow the domain in Firebase

Google sign-in only works on domains that Firebase trusts. In the [Firebase console](https://console.firebase.google.com), open **Authentication → Settings → Authorized domains** and add your Vercel domain (for example `slidebanai.vercel.app`). Email and password sign-in also needs to be turned on under **Authentication → Sign-in method**.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| `Could not resolve "../shared/schema"` during the build | Turn on *Include files outside of the Root Directory* in **Project Settings → General**. |
| Refreshing `/coach` gives a 404 | Make sure `vercel.json` is in `slide-banai-client/` and the Root Directory is `slide-banai-client`. |
| Google sign-in fails with `auth/unauthorized-domain` | Add the Vercel domain to Firebase **Authorized domains**. |
| AI, OCR or Canva features don't work | They need the backend. Deploy `slide-banai-server` and set `VITE_API_URL`. |

## API Overview

All endpoints are served under `/api`. Most require a signed-in session.

| Area | Method | Endpoint | Description |
| --- | --- | --- | --- |
| **Auth** | `POST` | `/api/register` | Create an account |
| | `POST` | `/api/login` | Sign in with email and password |
| | `POST` | `/api/auth/google` | Sign in with a Firebase Google token |
| | `POST` | `/api/logout` | Sign out |
| | `GET` | `/api/user` | Get the current user |
| **Presentations** | `POST` | `/api/presentations` | Create a presentation |
| | `GET` | `/api/presentations` | List your presentations |
| | `GET` | `/api/presentations/shared` | List presentations shared with you |
| | `GET` / `PUT` / `DELETE` | `/api/presentations/:id` | Read, update, or delete a presentation |
| **Slides** | `POST` | `/api/slides` | Add a slide |
| | `GET` | `/api/presentations/:id/slides` | List a presentation's slides |
| | `PUT` | `/api/slides/:id` | Update a slide |
| **AI** | `POST` | `/api/ai/generate-slides` | Generate slides from a topic |
| | `POST` | `/api/ai/summarize` | Summarise text |
| **OCR** | `POST` | `/api/ocr/extract` | Extract text from an uploaded file |
| | `POST` | `/api/ocr/summarize` | Summarise extracted text into slides |
| **Canva** | `GET` | `/api/canva/templates` | List Canva templates |
| | `POST` | `/api/canva/presentations` | Create a presentation in Canva |
| | `GET` | `/api/canva/designs/:designId` | Get a Canva design |
| **Templates** | `GET` | `/api/templates` | List built-in slide templates |

## Team

SlideBanai was built by **Team CurlZero**, a team of five:

| Member | Role |
| --- | --- |
| [**Mahfuz Hasan Reza**](https://github.com/mahfuzhasanreza) | Frontend: set up the React + TypeScript client and built its pages |
| **Robiul Awoul Robin** | Team member |
| **Zobaer Ibn Razzaque** | Team member |
| **Sadman Adib** | Team member |
| **Maisha Maliha Neha** | Team member |

## Acknowledgements

- Built for the CSE Project Show at **United International University (UIU)**, Spring 2025, where it won **Champion**.
- [OpenAI](https://openai.com), [Canva](https://www.canva.dev), [Firebase](https://firebase.google.com), [Tesseract.js](https://tesseract.projectnaptha.com), and [shadcn/ui](https://ui.shadcn.com).

---

<div align="center">
  <sub>Made with Team CurlZero.</sub>
</div>
