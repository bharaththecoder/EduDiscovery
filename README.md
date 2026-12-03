<div align="center">
  <img src="./public/logo.jpg" alt="EduDiscovery Logo" width="96" height="96" style="border-radius: 20px;" />
  <h1>EduDiscovery — AP EAPCET College Discovery & Counseling Platform</h1>
  <p>
    <strong>Discover, compare, and predict engineering admissions across Andhra Pradesh with verified APSCHE cutoffs, APHERMC statutory fees, and a $0-cost ZeroGPU AI Counselor.</strong>
  </p>

  <p>
    <a href="https://edu-discovery.vercel.app"><img src="https://img.shields.io/badge/Live%20App-edu--discovery.vercel.app-059669?style=for-the-badge&logo=vercel&logoColor=white" alt="Live App" /></a>
    <img src="https://img.shields.io/badge/Tests-420%20Passing-10b981?style=for-the-badge&logo=vitest&logoColor=white" alt="Tests" />
    <img src="https://img.shields.io/badge/React-19%20%2B%20Vite%208-0ea5e9?style=for-the-badge&logo=react&logoColor=white" alt="React" />
    <img src="https://img.shields.io/badge/AI-Hugging%20Face%20ZeroGPU-f59e0b?style=for-the-badge&logo=huggingface&logoColor=white" alt="ZeroGPU AI" />
  </p>
</div>

---

## Key Features

- **EduAI Counselor (Gemini-Style Chat):** $0-cost AI assistant powered by **Hugging Face Spaces (ZeroGPU)** with an instant **Verified Local EAPCET Engine** fallback. Answers rank, cutoff, JVD fee reimbursement, and branch/career questions.
- **AP EAPCET Web-Options Assistant:** Enter your rank, category, gender, and region (`AU` / `SVU`) to generate a prioritized **Dream → Target → Safe** choice sheet with official counseling codes.
- **3-Year Official APSCHE Cutoffs:** Historical closing ranks (2022–2024) and branch-wise **Admission Probability Analysis**.
- **Side-by-Side College Compare:** Compare up to 4 AP engineering institutions on fees, NAAC/NIRF ratings, placements, and cutoffs.
- **Candidate Counseling Vault & Profile:** Sync your rank, hall ticket, document verification checklist, and wishlist across Web and Android APK.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Framer Motion |
| **Backend / Auth / DB** | MongoDB Atlas (M0 Catalog & News), Firebase Auth (Google Sign-In), Vercel Serverless |
| **API & Security** | `/api/colleges` (rate-limited + Edge CDN), `/api/health`, `/api/sitemap`, `/api/alerts` (Upstash Redis ready) |
| **AI Inference** | Verified Local EAPCET Engine + Official APSCHE Cutoffs & APHERMC Fee Transparency |
| **Mobile** | Capacitor Android (`EduDiscovery.apk` with slim `localStorage` cache) |
| **Testing & CI** | Vitest (26 test files, 440 passing tests) + GitHub Actions CI |

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (.env)
# Add your Firebase keys and optional VITE_HF_SPACE_URL

# 3. Run development server
npm run dev

# 4. Run full test suite & production build
npx vitest run
npm run build
```

---

## v1.0.0 Android APK Release Notes

- **EduAI ZeroGPU Counselor:** Floating Gemini-style chat assistant on Home with grounded AP college links, Web-Options shortcut, and Verified Local Engine fallback.
- **Optimized & Compact APK:** Built with R8 code/resource shrinking and `arm64-v8a` ABI filtering for faster downloads and installation.
- **Full Mobile & iOS Safari Polish:** Fixed card image proportions, prevented input auto-zoom, and added portal-layered modals above mobile navigation.
- **Web-Options & Compare Upgrades:** Fixed Dream/Target/Safe tier filtering order and upgraded ComparePage spacing & layout.

---

## Legal & Links
- **Live Web App:** [https://edu-discovery.vercel.app](https://edu-discovery.vercel.app)
- **Privacy Policy:** [https://edu-discovery.vercel.app/privacy](https://edu-discovery.vercel.app/privacy)
- **Terms of Service:** [https://edu-discovery.vercel.app/terms](https://edu-discovery.vercel.app/terms)
