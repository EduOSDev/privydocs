# PrivyDocs — Privacy-First Offline AI Workspace  
### Chrome Built-in AI Challenge 2025 Entry

PrivyDocs is a **client-side document intelligence PWA** that allows users to edit, proofread, summarize, translate, and rewrite sensitive documents entirely **offline**, preserving full data privacy.  

---

## 🧠 Core Concept
Many professionals avoid cloud AI tools because their documents contain confidential data. PrivyDocs brings **AI assistance to the device**, powered by Chrome’s upcoming **Built-in AI APIs (Gemini Nano)**.  

When Chrome exposes `navigator.ai`, PrivyDocs seamlessly uses it.  
Until then, it runs **mock parity mode**, simulating identical outputs and UX — guaranteeing a functional, offline-ready experience today.

---

## 🧩 Tech Stack
| Layer | Tool |
|-------|------|
| Front End | Vanilla JS + Web Components |
| Storage | IndexedDB (local and offline) |
| Offline | Service Worker + PWA manifest |
| AI Adapter | `chromeAI.js` hybrid (real + mock fallback) |
| Build Target | Progressive Web App (PWA) |
| Browser | Chrome 144+ (Canary or Stable with flags) |

---

## ⚙️ Key APIs Used
- `Prompt API` (for multimodal text/image/audio inputs)  
- `Summarizer API` (text distillation)  
- `Proofreader API` (grammar & spelling improvement)  
- `Writer API` (text generation)  
- `Rewriter API` (style & tone variation)  
- `Translator API` (multilingual support)  

All calls automatically fall back to mock inference if the corresponding built-in model is unavailable.

---

> 🧩 Folder structure (as used in development & testing)

privydocs/
├── public/        # Manifest & icons
├── src/           # Core app source
│   ├── components # Web components
│   ├── ai         # Chrome AI integrations
│   ├── utils      # IndexedDB & helpers
│   └── service-worker.js
└── index.html     # Main entry point

---

## 💾 Offline Mode
PrivyDocs stores all workspace data locally using IndexedDB.  
Service Worker caching ensures full operation without a network.  

---

## 🚀 Run Instructions
1. Clone the repo  
   ```bash
   git clone https://github.com/EduOSDev/privydocs.git
   cd privydocs/src
   python -m http.server 80
