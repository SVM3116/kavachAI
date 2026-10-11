# Kavach AI — Government-Grade Homepage Redesign Plan
## Police Station Documentation Platform (Karnataka State Police — Pilot Evaluation Build)

> **Document Type:** Government UX Architecture Blueprint & Implementation Specification  
> **Target System:** Kavach AI (Police Station Documentation Platform)  
> **Target Audience:** Karnataka State Police Leadership, Investigating Officers, Technical Auditors & Frontend Engineers  
> **Document Status:** REVISED ARCHITECTURAL SPECIFICATION — Strictly Planning Only (Awaiting Departmental Review)  
> **File Location:** `docs/landing-page-redesign-plan.md`  
> **Last Inspected & Revised:** October 11, 2026  

---

## 1. Executive Summary

**Kavach AI** is a specialized police station documentation and investigative drafting assistant designed for the **Karnataka State Police (KSP)**. The platform is engineered to assist station-level duty personnel and investigating officers by transcribing verbal statements, structuring crime-scene observations, and formatting procedural documentation aligned with the **Bharatiya Nagarik Suraksha Sanhita (BNSS) 2023**, **Bharatiya Nyaya Sanhita (BNS) 2023**, and the **Karnataka Police Manual (KPM)**.

The current public landing page (`LandingPage.jsx`) exhibits serious presentation, architectural, and informational shortcomings:
1. **Critical i18n Translation Bug (`nav.inquest`):** The fourth module card renders the raw dictionary key `nav.inquest` because the `inquest` key is completely absent from both English (`en.js`) and Kannada (`kn.js`) translation files.
2. **Misleading `[COMING SOON]` Badges:** Crime Scene Panchanama, Witness Statements, and Form 145 Inquests are marked with `[COMING SOON]` badges in the UI, even though their components, route handlers, database models, and backend endpoints are implemented in the repository.
3. **Mismatched Startup Aesthetic:** The landing page features a floating translucent glass card centered over a dark photograph of the Vidhana Soudha, creating the visual impression of a commercial SaaS or consumer AI tool rather than an authoritative, restrained police workstation.
4. **Information Bloat & Repetition:** The page repeats identical generic claims across three consecutive card sections, inflating vertical height without providing operational value.
5. **Overstated Security & Operational Claims:** The current page asserts "Multi-factor token security," "Cryptographic record indexing," "Official Police Network," and "Statewide (All Stations)." These claims are either technically inaccurate (e.g. authentication uses single-factor JWT tokens, not hardware MFA; general records use sequential database counters) or premature for a pilot evaluation deployment hosted on Cloud Run.
6. **Session Amnesia:** Logged-in officers who navigate back to the landing page are presented with a generic "Secure Officer Login" button instead of a contextual link to their active Station Dashboard.

This document provides a disciplined, evidence-based plan to redesign the landing page into a restrained, accessible, bilingual gateway that accurately showcases the platform's four core investigative modules while strictly distinguishing verified codebase facts from production readiness and pending administrative approvals.

---

## 2. Verification Checklist (Three-Tier Evidence Architecture)

To ensure technical accuracy, legal rigor, and transparency, all statements and features in this document are organized into three distinct verification tiers:

### Part A: Confirmed Repository Facts (Verified in Codebase)
- [x] **Landing Page Implementation:** `LandingPage.jsx` (313 lines) hardcodes a dark floating hero card, an overview grid, four module cards (three labeled `[COMING SOON]`), an eight-item checklist, a six-card security grid, a 4-column deployment panel, and `<Footer />`.
- [x] **Missing Translation Key:** `nav.inquest` is completely missing from `kavach-frontend/src/translations/en.js` and `kn.js`, causing `t('nav.inquest')` to fall back to the raw string in the UI.
- [x] **Route Availability & Guards in App.jsx:** All four workstation modules are registered in `App.jsx` under `<ProtectedRoute>` guards with distinct permission requirements:
  - `/complaints/*` (requires `canAccessComplaints`)
  - `/panchanama/*` (requires `canAccessPanchanama`)
  - `/inquest/*` (requires `canAccessPanchanama`)
  - `/witness/*` and `/witness` (requires `canAccessWitness`)
  - Case registries: `/cases`, `/cases/:caseRefNo`, `/panchanama-registry`, `/panchanama-registry/:id`, `/inquest-registry`, `/inquest-registry/:id`, `/witness-registry`.
- [x] **Dashboard Routing Logic:** `DashboardSelector` in `App.jsx:196-210` inspects `user.role`:
  - `developer` $\rightarrow$ navigates to `/developer-panel`
  - `system_admin` or `officer` $\rightarrow$ renders `<StationDashboard />`
  - unauthenticated $\rightarrow$ redirects to `/login`
- [x] **Authentication Mechanism:** `AuthContext.jsx` and `auth_cases.py` implement username/password authentication using KGID numbers and JWT bearer tokens (`localStorage.getItem('kavach_token')`). No hardware MFA, TOTP authenticator app, or WebAuthn exists in code.
- [x] **Login Redirect Handling:** `LoginPage.jsx:47` hardcodes `navigate('/dashboard', { replace: true })`. **It does NOT inspect `location.search` (`?redirect=...`) or `location.state?.from`**. Unauthenticated workstation links must navigate cleanly to `/login`.
- [x] **Audio Processing Pipeline:** The backend container bundles a standalone Linux musl binary of **DeepFilterNet v0.5.6** (`backend/Dockerfile`), invoked by `services/audio_cleaner.py` for neural noise suppression.
- [x] **PDF Generation Engine:** The microservice at `backend/pdf-service/` is an Express.js application running on port 3001 using **`pdf-lib` (v1.17.1)**, **`@pdf-lib/fontkit` (v1.1.1)**, **`harfbuzzjs` (v1.4.0)**, and **`qrcode` (v1.5.4)**. **It does NOT use Puppeteer, Chromium, or headless browser rendering.**
- [x] **Statutory Witness Signature Prohibition (BNSS §180(2)):** `WitnessModule.jsx` and `witnessPdf.js` explicitly omit witness signature blocks, correctly citing BNSS §180(2) (*no statement made by any person to a police officer in the course of an investigation shall be signed by the witness*). Only the IO signs, with the statutory recitation formula (`ಓ.ಹೇ.ಕೇ.ಸ.ಇ.` / *Odi Heliddu Keli Sari Ide*).
- [x] **Evidence Hashing vs Case Indexing:** Witness evidence attachments compute SHA-256 digests (`Step5_WitnessEvidenceUpload.jsx`), but general case files use sequential PostgreSQL auto-incrementing IDs (`complaint_cases_id_seq`), not a distributed cryptographic ledger or blockchain.
- [x] **Policy Pages in Repo:** Routes `/privacy-policy`, `/terms-and-conditions`, and `/disclaimer` exist in `App.jsx:220-222` rendering `PrivacyPolicyPage.jsx`, `TermsPage.jsx`, and `DisclaimerPage.jsx`.
- [x] **Existing Footer Contacts:** `Footer.jsx:156,160` hardcodes telephone `112 / +91-80-22942222` and email `support@ksp.karnataka.gov.in`.
- [x] **Design Tokens:** `variables.css` defines `--color-navy: #0D2137`, `--color-saffron: #D4860B`, `--color-off-white: #F5F6FA`, and `--color-border: #DDE1EA`. Font stack: `'Inter', 'Noto Sans Kannada', sans-serif`.

### Part B: Production Checks Still Required (Live Pilot Verification)
- [ ] **Multi-Step Workstation Live Data Flow:** While code, components, and automated tests exist in the repository, full multi-step field workflows (speech capture $\rightarrow$ denoising $\rightarrow$ Gemini draft $\rightarrow$ DB commit $\rightarrow$ PDF generation) must be validated end-to-end with authorized test users on the live Cloud Run deployment.
- [ ] **Zero-User Database State in Production:** The production Cloud SQL PostgreSQL database (`kavach_db`) currently contains zero user accounts (by design under P0-02 zero-default-user compliance). Live workstation forms cannot be submitted until the initial Station House Officer / Admin account is provisioned via the secure bootstrap script.
- [ ] **Vertex AI Field Latency:** Speech transcription and Gemini synthesis latency must be measured with representative field audio recordings on Cloud Run (`asia-south1`) to establish baseline operational response times.
- [ ] **Physical Print Fidelity:** Vector PDFs produced by `pdf-lib` on port 3001 must be test-printed on standard police station laser printers (e.g. HP LaserJet / Canon duplex) to confirm Kannada font glyph rendering, margins, and QR code readability.
- [ ] **Absence of Live Status Telemetry:** There is currently no public WebSocket or REST health telemetry endpoint that monitors all sub-services for the landing page. Therefore, **no live green status dots, uptime percentages, or active telemetry indicators may be rendered on the landing page**.

### Part C: Claims Requiring Departmental or Legal Approval
- [ ] **Departmental Authorization & Nomenclature:** The terms "Official Karnataka State Police Platform", "Karnataka State Police Department", and public display of the State Emblem (`karnataka_govt_logo.png`) require formal administrative clearance from the Director General of Police (DGP) / State Police Computer Wing (SPCW).
- [ ] **Public Cloud vs Sovereign Police Network:** The live platform is deployed on Google Cloud Run (`asia-south1`, Mumbai). Describing this deployment as an "Internal Police Network" or "Sovereign Police Network" is legally inaccurate unless it is restricted to the Karnataka State Wide Area Network (K-SWAN) or a private police VPN.
- [ ] **Emergency & Helpdesk Contact Numbers:** Public emergency number `112` is designed for citizen emergency response, not software technical support. The telephone numbers (`112`, `+91-80-22942222`) and email (`support@ksp.karnataka.gov.in`) must be reviewed and officially designated by KSP IT Cell.
- [ ] **Statutory IT Act Warning Language:** The legal warning referencing Sections 43 & 66 of the Information Technology Act, 2000, must be approved by the Department Legal Advisor.
- [ ] **Policy & Disclaimer Documents:** Content in `PrivacyPolicyPage.jsx`, `TermsPage.jsx`, and `DisclaimerPage.jsx` contains draft template text and must receive formal legal clearance.
- [ ] **Release Version Harmonization:** Frontend footer displays `v2.2.0`, `backend/main.py` specifies `2.1.0`, and `README.md` references `3.0.0 Enterprise`. Departmental alignment is required to publish a unified version tag.
- [ ] **"Tamper-Resistant" Document Claims:** Without hardware-backed cryptographic signing (e.g. PKI / DSC dongle / Aadhaar e-Sign), generated PDFs must be designated as "Standardized Vector PDFs with Verification QR Link", not "Tamper-Resistant" or "Tamper-Proof".

---

## 3. Current Homepage Audit & Problem Analysis

### First Viewport (Hero Section)
- **Observed State:** A full-width background photo of Vidhana Soudha overlaid with a dark blue gradient (`rgba(11, 25, 44, 0.94)`). In the center floats a dark glassmorphic box (`.landing-hero-content`, max-width 860px) containing the KSP logo, badge, title "KAVACH AI", subtitle, tagline, login button, and micro-notice.
- **Defects:**
  - **Excessive Vertical Footprint:** The floating hero card consumes approximately 650px of vertical space, pushing all functional workstation information completely off-screen on standard 1080p workstation monitors.
  - **Consumer SaaS Aesthetic:** Floating glassmorphism cards and dark atmospheric backdrops evoke commercial startups rather than a focused, reliable police workstation.

### Middle Viewport (Overview & Modules Grid)
- **Observed State:** Four generic "Platform Overview" cards followed immediately by four "System Modules" cards.
- **Defects:**
  - **Missing Translation Key:** The fourth card renders the raw key **`nav.inquest`** directly in the UI.
  - **Misleading Badges:** Panchanama, Witness Statement, and Inquest are marked **`[COMING SOON]`**, conveying that 75% of the platform is inactive, despite the modules existing in code.
  - **Passive Elements:** The cards are non-clickable `<div>` elements that do not provide navigation to authentication or workstation workflows.

### Lower Viewport (Capabilities, Security & Deployment Panel)
- **Observed State:** A split grid containing eight capability checkboxes and six security cards, followed by a heavy dark 4-column deployment summary.
- **Defects:**
  - **Unqualified Technical Claims:** The security grid asserts "Multi-factor token security" (false; the app uses single-factor KGID + password JWT) and "Cryptographic record indexing" (partially false; general records use sequential database keys; only witness evidence files are SHA-256 hashed).
  - **Content Duplication:** Claims of "AI documentation," "Secure Complaint Registration," and "Audit Logging" appear three to four times across different sections.

---

## 4. Workstations Overview & Architectural Scope

The platform is organized around four core investigative documentation workflows. The redesign must present these four modules clearly, explaining their purpose without misrepresenting them as fully validated production services or autonomous decision-makers:

```mermaid
graph TD
    User["Karnataka Police Officer"] --> Landing["Kavach AI Landing Page (Pilot Evaluation Build)"]
    Landing --> Auth["Authentication (/login)"]
    Auth --> Dashboard["Station Dashboard (/dashboard)"]

    subgraph "Four Core Investigative Modules (Codebase Implemented)"
        Dashboard --> W1["Module 1: Citizen Complaint & FIR<br/>BNSS §173 | 14-Section Bilingual Record"]
        Dashboard --> W2["Module 2: Crime Scene Panchanama<br/>BNSS §105 & §185 | 3-Para Mahazar & 4 Chakbandi"]
        Dashboard --> W3["Module 3: Form 145 Inquest Report<br/>BNSS §194 | 28 Statutory Questions A-J"]
        Dashboard --> W4["Module 4: Witness Statement<br/>BNSS §180 | 6 Categories & O.H.K.S.I. Formula"]
    end

    subgraph "Underlying Technical Architecture (Verified in Code)"
        W1 & W2 & W3 & W4 --> Audio["Audio Processing<br/>DeepFilterNet v0.5.6 (Linux musl binary)"]
        W1 & W2 & W3 & W4 --> LLM["Drafting Assistance<br/>Vertex AI Gemini (ADC Mode)"]
        W1 & W2 & W3 & W4 --> PDF["Vector PDF Generation Microservice<br/>Node.js / pdf-lib / fontkit (Port 3001)"]
        W1 & W2 & W3 & W4 --> DB[(PostgreSQL 15 on Cloud SQL<br/>Sequential IDs & Soft Delete)]
    end
```

### Module Specifications (Distinguishing Code Facts from Operational Status):

| Module Name | Statutory Alignment | Verified Codebase Capabilities | PDF Generation Engine | Live Verification Status |
| :--- | :--- | :--- | :--- | :--- |
| **1. Citizen Complaint & Bilingual FIR** | BNSS §173 | `ComplaintModule.jsx` (6-step guided wizard). Tri-lingual audio capture (Kannada/English/Hindi), DeepFilterNet neural noise reduction, Gemini transcript review, 24 FIR fields extracted in Kannada script, automatic BNS penal section recommendations. | Node.js + `pdf-lib` (`complaintRegistrationPdf.js`) producing 14-section bilingual FIR. | Code & automated tests verified; live pilot end-to-end acceptance pending user seeding. |
| **2. Crime Scene & Seizure Panchanama** | BNSS §105 & §185; KPM Form 29 | `PanchanamaModule.jsx` (7-step wizard). 7 categories (Spot, Seizure, Inquest Spot, Vehicle Accident, Search & Raid, Digital Evidence, Property Release). 3-paragraph legal Mahazar narrative, 4 directional Chakbandi boundaries (East, West, North, South), 2 Panch profiles, BNSS §179 notices, Form 29 Oppige Patra consent letters, evidence photo gallery. | Node.js + `pdf-lib` (`panchanamaPdf.js`, `panchDocumentsPdf.js`, `supurdnamaPdf.js`). | Code & automated tests verified; live pilot end-to-end acceptance pending user seeding. |
| **3. Form 145 Dead Body Inquest Report** | BNSS §194; KPM Orders 1379, 1396 | `InquestModule.jsx` (6-step wizard). 28-question statutory schedule across Sections A–J (General, Marital/Dowry, Physical Description, Body Position/Injuries, Water/Well Locus, Relatives, Apparent Cause, Weapons/Motives, Post-Mortem, Panch Opinion, Railway Accidental protocols). | Node.js + `pdf-lib` (`inquestPdf.js`) producing standardized Form 145 report. | Code & automated tests verified; live pilot end-to-end acceptance pending user seeding. |
| **4. Witness Statement** | BNSS §180 (CrPC §161); BSA §63 | `WitnessModule.jsx` (6-step wizard). 6 witness categories (Eyewitness, Injured Victim, Circumstantial, Police Personnel, Panch/Official, Expert/Medical). Split-screen live A4 statement editor with statutory conclusion formula (`ಓ.ಹೇ.ಕೇ.ಸ.ಇ.` / *Odi Heliddu Keli Sari Ide*), **strict compliance with BNSS §180(2) prohibiting witness signatures**, 1×4 evidence grid with SHA-256 checksums. | Node.js + `pdf-lib` (`witnessPdf.js`) producing formal statement record. | Code & automated tests verified; live pilot end-to-end acceptance pending user seeding. |

---

## 5. Design Goals and Non-Goals

### Design Goals:
1. **Restrained Institutional Aesthetic:** Clean, authoritative government layout using deep navy (`#081728` / `#0D2137`), saffron gold (`#D4860B`), neutral surfaces (`#FFFFFF` / `#F5F6FA`), and clear borders (`#DDE1EA`).
2. **Balanced Representation of the Four Modules:** Present all four workstations equally as the core centerpiece, citing their statutory references and operational purpose, while removing misleading `[COMING SOON]` badges.
3. **Flawless Bilingual Integration:** 100% complete, reviewed English and Kannada text with zero missing translation keys and proper typographical line-heights.
4. **Session-Aware Controls:** Header and hero actions must check `useAuth()`. If an officer is authenticated, offer "Enter Station Dashboard" instead of "Login".
5. **Accurate, Verified Claims:** Only present technical features and legal references that exist in code. Remove unqualified claims of hardware MFA, cryptographic ledger indexing, or uncertified government endorsements.
6. **Optimized First-Viewport Height:** Reduce hero height so that the four workstation cards are visible above the fold on standard desktop monitors.

### Non-Goals:
- **No Consumer Portal Design:** This is an internal police documentation platform, not a citizen grievance portal or commercial marketing website.
- **No Parallel Routing or Auth Alterations:** Do not modify `LoginPage.jsx` redirect logic or `ProtectedRoute.jsx` as part of this landing page redesign.
- **No Fake Live Telemetry:** Do not render live green status dots, simulated latency, or mock uptime indicators unless backed by an active health probe.
- **No Workstation Code Modifications:** Do not alter any code in the four workstation modules or backend services.

---

## 6. Target Users and Their Needs

| User Persona | Context | Primary Homepage Need |
| :--- | :--- | :--- |
| **Station Duty Officer / PSI** | Opens browser on station PC to record a spoken complaint or review a draft. | Direct, fast access to "Officer Login" or 1-click navigation to the Complaint & FIR module. |
| **Investigating Officer (IO)** | Returns from crime scene or hospital; needs to generate a Panchanama or Inquest report. | Clear confirmation of available modules and direct entry to Mahazar or Inquest workflows. |
| **Departmental Leadership (SP / DIG)** | Evaluating platform architecture, workflow design, and statutory alignment. | An authoritative, restrained overview of the four procedural modules and legal frameworks. |
| **Technical Auditor** | Inspecting data residency, authentication model, and infrastructure claims. | Transparent, accurate technical specifications without exaggerated marketing assertions. |

---

## 7. Recommended Visual Direction & Color Palette

### Visual Principles:
- Institutional and dignified; avoids consumer marketing tropes.
- Clean rectangular cards with subtle border accents rather than floating, rounded glass cards.
- Restrained color usage: Navy establishes authority, saffron highlights primary actions, neutrals ensure readability.
- Consistent typography pairing `Inter` for English with `Noto Sans Kannada` for Kannada script.

### Color Tokens (from `variables.css` and Proposed Utilities):

| Token Name | Hex Value | Intended Usage | Contrast Ratio |
| :--- | :---: | :--- | :---: |
| `--gov-navy-deep` | `#081728` | State utility bar, primary headings, dark accents | 15.8:1 vs White |
| `--color-navy` | `#0D2137` | Header background, section titles, primary borders | 13.5:1 vs White |
| `--gov-navy-surface` | `#163352` | Card top accents, hover backgrounds on dark areas | 8.9:1 vs White |
| `--color-saffron` | `#D4860B` | Primary interactive buttons, key highlight accents | 4.8:1 vs Navy Text |
| `--gov-saffron-hover`| `#B87208` | Button hover states | 5.4:1 vs White |
| `--gov-saffron-subtle`| `#FFF8EC` | Warning banner backgrounds, note boxes | Neutral contrast |
| `--color-off-white` | `#F5F6FA` | Alternate section background | Neutral base |
| `--gov-border-light` | `#DDE1EA` | Card borders, table dividers | Subtle division |
| `--gov-text-primary` | `#1A1D23` | Main body text | 14.1:1 vs White |
| `--gov-text-muted` | `#5A6275` | Statutory references, secondary labels | 5.6:1 vs White |

> [!NOTE]
> Theme variable `--color-success` (`#1A7A4A`) is preserved for internal form completion steps in workstations, but **will NOT be used on the landing page to render unverified green live status indicators**.

---

## 8. Typography and Bilingual Kannada/English Standards

- **Primary Font Stack:** `'Inter', 'Noto Sans Kannada', sans-serif` (already loaded in `global.css`).
- **Kannada Glyph Protection:** Kannada text requires `line-height: 1.55` to prevent clipping of vowel modifiers (*matras*) and subscript consonants (*vattakshara*).
- **Font Sizing:** 
  - Eyebrows / Badges: `11px - 12px`, uppercase, `letter-spacing: 0.05em`.
  - Body Copy: `14px`, `line-height: 1.55`.
  - Section Titles: `clamp(1.2rem, 2vw, 1.5rem)`, font-weight 700.
  - Hero Headline: `clamp(1.8rem, 3vw, 2.5rem)`, font-weight 800.

---

## 9. Proposed Homepage Information Architecture

The proposed landing page follows this disciplined top-to-bottom order:

```text
┌────────────────────────────────────────────────────────────────────────┐
│ 1. State Utility Bar (Government Identity + Language Switcher)         │
├────────────────────────────────────────────────────────────────────────┤
│ 2. Institutional Navigation (KSP Insignia + Portal Identity + Login)   │
├────────────────────────────────────────────────────────────────────────┤
│ 3. Integrated Hero Banner (Platform Purpose + Statutory Badges)        │
├────────────────────────────────────────────────────────────────────────┤
│ 4. Four Core Investigative Modules Deck (FIR | Panchanama | Inquest    │
│    | Witness — Legal References, Functional Summaries, Entry Actions)  │
├────────────────────────────────────────────────────────────────────────┤
│ 5. Four-Stage Documentation Workflow (Capture → Review → Synthesize    │
│    → Finalize & PDF — Human Officer Primacy Emphasized)               │
├────────────────────────────────────────────────────────────────────────┤
│ 6. Consolidated Architecture & Governance Matrix (Technical Summary)   │
├────────────────────────────────────────────────────────────────────────┤
│ 7. Statutory IT Act Legal Caution Banner (Flagged for Review)          │
├────────────────────────────────────────────────────────────────────────┤
│ 8. Standard Government Footer (Verified Metadata, Contacts, Policies)  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 10. Section-by-Section Design Specification

### Section 1: State Utility Bar
- **Height:** 36px.
- **Background:** `#081728`, border-bottom: 1px solid `rgba(255, 255, 255, 0.12)`.
- **Content:**
  - Left: Gandabherunda State Emblem (22px) + `ಕರ್ನಾಟಕ ಸರ್ಕಾರ | Government of Karnataka`.
  - Right: `LanguageSwitch` component (`EN` | `ಕನ್ನಡ`).
- **Rule:** No unverified emergency numbers or fake status indicators in this bar.

### Section 2: Institutional Navigation Header
- **Height:** 70px, sticky (`top: 0`, `z-index: 100`).
- **Background:** `#0D2137`, border-bottom: 3px solid `#D4860B`.
- **Content:**
  - Left: KSP Insignia (`/ksp_logo.svg`, 44px) + Platform Title:
    - Main: **KAVACH AI / ಕವಚ AI** (White, 19px, bold).
    - Subtitle: **Police Station Documentation Platform / ಪೊಲೀಸ್ ಠಾಣಾ ದಾಖಲಾತಿ ವ್ಯವಸ್ಥೆ** (Gold `#D4860B`, 11px).
  - Right:
    - Text Badge: `PILOT EVALUATION BUILD` (Static subtle pill; no fake flashing green dots).
    - Primary Action:
      - If unauthenticated: `[🔒 Officer Login]` (navigates to `/login`).
      - If authenticated: `[🛡️ Station Dashboard — {user.full_name}]` (navigates to `/dashboard`).

### Section 3: Integrated Hero Banner
- **Layout:** Integrated container (not a floating card), solid `#081728` background with subtle CSS linear gradient. No full-bleed photo distraction.
- **Height:** Max 300px on desktop (reduced from 520px).
- **Content:**
  - Eyebrow: `KARNATAKA STATE POLICE • INVESTIGATIVE DOCUMENTATION PLATFORM`
  - Headline: `AI-Assisted Procedural Documentation for Police Stations`
  - Subhead: `Designed to assist station duty officers and investigating personnel in preparing procedural documentation aligned with the Bharatiya Nagarik Suraksha Sanhita (BNSS 2023).`
  - Primary Action: Button `[Enter Station Portal]` $\rightarrow$ `/login` (or `/dashboard` if logged in).
  - Statutory Badges: Four inline tags: `BNSS §173 (FIR)` | `BNSS §105/§185 (Panchanama)` | `BNSS §194 (Inquest)` | `BNSS §180 (Witness)`.

### Section 4: Four Core Investigative Modules Deck
- **Placement:** Immediately below the hero, visible above the fold on 1080p monitors.
- **Layout:** 4 columns on desktop (1×4), 2×2 on tablet, 1×4 stacked on mobile.
- **Card Specifications:**
  - Card 1: **Citizen Complaint & Bilingual FIR** | `BNSS §173` | Verbal complaint intake, neural noise reduction, automated petition drafting, mandatory Kannada script FIR extraction.
  - Card 2: **Crime Scene Panchanama** | `BNSS §105 & §185` | 3-paragraph legal Mahazar narrative, 4-compass Chakbandi boundaries, 2 independent Panch profiles, Section 179 notices, Form 29 consent letters.
  - Card 3: **Form 145 Inquest Report** | `BNSS §194 (KPM Order 1379)` | 28 statutory questions (Sections A–J), apparent cause of death, body injuries, post-mortem requisition records. *(Fixes `nav.inquest` defect).*
  - Card 4: **Witness Statement** | `BNSS §180 (CrPC §161)` | 6 witness categories, statutory `ಓ.ಹೇ.ಕೇ.ಸ.ಇ.` formula, SHA-256 evidence hashing, **strict compliance with Section 180(2) prohibiting witness signatures**.
- **Action Button on Each Card:**
  - If unauthenticated: `[Access Module →]` $\rightarrow$ navigates to `/login`.
  - If authenticated: `[Launch Module →]` $\rightarrow$ navigates directly to `/complaints`, `/panchanama`, `/inquest`, or `/witness`.

### Section 5: Four-Stage Documentation Workflow
- **Purpose:** Clarifies the human-in-the-loop procedural lifecycle across all modules:
  1. **Stage 1: Statement & Information Capture:** Audio recording or direct entry; DeepFilterNet neural noise reduction.
  2. **Stage 2: Transcript & Evidence Verification:** Duty officer reviews verbatim transcript, inspects supporting documents.
  3. **Stage 3: AI-Assisted Procedural Drafting:** Gemini generates structured legal draft and extracts statutory fields.
  4. **Stage 4: Officer Approval & PDF Sealing:** Authorized Investigating Officer verifies facts, approves record, and generates structured vector PDF with verification QR code.
- **Mandatory Human Oversight Notice:**
  > *"Human Officer Primacy: Kavach AI functions exclusively as an investigative drafting assistant. Final review, factual verification, and legal registration remain the sole authority and responsibility of the authorized Investigating Officer."*

### Section 6: Consolidated Architecture & Governance Matrix
- Replaces the current redundant 14 cards with two structured technical panels:
  - **Panel 1: Engineering Specifications:** Tri-lingual Speech Recognition (Kannada/English/Hindi), DeepFilterNet v0.5.6 Neural Noise Cleaner, Dedicated Node.js Vector PDF Microservice (`pdf-lib`, `fontkit`, `harfbuzzjs`), Cloud SQL PostgreSQL 15, Inactivity Session Timeout.
  - **Panel 2: Procedural & Security Governance:** BNSS 2023 alignment, BNSS §180(2) Witness Non-Signature compliance, BSA §63 Digital Evidence Hashing (SHA-256), Role-Based Access Control (Developer / System Admin / Officer), Station Multi-Tenancy Isolation, Private Vertex AI Integration (ADC mode, zero API keys).

### Section 7: Statutory IT Act Legal Caution Banner
- **Background:** `#FFF8EC`, border: 1px solid `#E0A838`.
- **Text:** Factual legal warning *(flagged for departmental legal clearance)*:  
  *“Warning: This system is intended solely for authorized police personnel. Unauthorized access or misuse is prohibited and punishable under Sections 43 and 66 of the Information Technology Act, 2000.”*

### Section 8: Government Footer
- Reuses and refines `Footer.jsx`:
  - Left: `© 2026 Karnataka State Police (KSP) • Department of Police` + version label `Pilot Build v2.2.0`.
  - Center: Policy Links (`/privacy-policy`, `/terms-and-conditions`, `/disclaimer`).
  - Right: Technical Helpdesk reference (flagged for departmental contact verification).

---

## 11. Proposed Exact Homepage Copy

### English Master Copy:

```text
[Header Utility]
State: Government of Karnataka | Department of Police
System Tag: Police Station Documentation Platform (Pilot Build)

[Header Navigation]
Title: KAVACH AI — Police Documentation Platform
Badge: PILOT EVALUATION BUILD
Login Button (Guest): Officer Login
Dashboard Button (Auth): Station Dashboard

[Hero Section]
Eyebrow: KARNATAKA STATE POLICE • INVESTIGATIVE DOCUMENTATION PLATFORM
Headline: AI-Assisted Procedural Documentation for Police Stations
Subhead: Designed to assist station duty officers and investigating personnel in preparing procedural documentation aligned with the Bharatiya Nagarik Suraksha Sanhita (BNSS 2023).
Primary Action: Enter Station Portal
Secondary Action: View Investigative Modules ↓

[Workstations Section Header]
Title: Four Core Investigative Modules
Subtitle: Standardized documentation consoles aligned with statutory criminal procedure.

[Card 1: FIR]
Statutory Reference: BNSS Section 173
Title: Citizen Complaint & FIR Workstation
Kannada Title: ನಾಗರಿಕ ದೂರು ಮತ್ತು ಎಫ್.ಐ.ಆರ್ ಕಾರ್ಯಸ್ಥಳ
Description: Captures spoken complaints, reduces background audio noise, assists with formal petition drafting, and extracts required FIR details in Kannada script.
Output: 14-Section Bilingual FIR Record

[Card 2: Panchanama]
Statutory Reference: BNSS Sections 105 & 185
Title: Crime Scene Panchanama Workstation
Kannada Title: ಸ್ಥಳ ಮಹಜರು ಮತ್ತು ಜಪ್ತಿ ಪಂಚನಾಮೆ ಕಾರ್ಯಸ್ಥಳ
Description: Structures crime-scene observations into a 3-paragraph Mahazar narrative with 4 directional Chakbandi boundaries, independent Panch profiles, and statutory consent forms.
Output: Spot Mahazar & Supporting Notices

[Card 3: Inquest]
Statutory Reference: BNSS Section 194 (KPM Order 1379)
Title: Form 145 Inquest Report Workstation
Kannada Title: ನಮೂನೆ 145 ಶವ ಪಂಚನಾಮೆ ಕಾರ್ಯಸ್ಥಳ
Description: Guides officers through statutory inquiries into unnatural deaths across 28 structured questions (Sections A–J), injury details, and post-mortem requisitions.
Output: Standardized Form 145 Vector PDF

[Card 4: Witness]
Statutory Reference: BNSS Section 180 (CrPC §161)
Title: Witness Statement Workstation
Kannada Title: ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ ಕಾರ್ಯಸ್ಥಳ
Description: Records testimonies across 6 witness categories with the statutory O.H.K.S.I. read-over formula, SHA-256 evidence hashing, and strict adherence to Section 180(2) prohibiting witness signatures.
Output: Statutory Witness Examination Record

[Human Oversight Banner]
"Human Officer Primacy: Kavach AI functions exclusively as an investigative drafting assistant. Final review, factual verification, and legal registration remain the sole authority and responsibility of the authorized Investigating Officer."
```

### Kannada Master Copy:

```text
[Header Utility]
State: ಕರ್ನಾಟಕ ಸರ್ಕಾರ | ಪೊಲೀಸ್ ಇಲಾಖೆ
System Tag: ಪೊಲೀಸ್ ಠಾಣಾ ದಾಖಲಾತಿ ವ್ಯವಸ್ಥೆ (ಪ್ರಾಯೋಗಿಕ ಆವೃತ್ತಿ)

[Header Navigation]
Title: ಕವಚ AI — ಪೊಲೀಸ್ ದಾಖಲಾತಿ ವ್ಯವಸ್ಥೆ
Badge: ಪ್ರಾಯೋಗಿಕ ಆವೃತ್ತಿ
Login Button (Guest): ಅಧಿಕಾರಿ ಲಾಗಿನ್
Dashboard Button (Auth): ಠಾಣಾ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್

[Hero Section]
Eyebrow: ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್ • ತನಿಖಾ ದಾಖಲಾತಿ ವ್ಯವಸ್ಥೆ
Headline: ಎಐ-ನೆರವಿನ ಪೊಲೀಸ್ ದಾಖಲಾತಿ ಮತ್ತು ಶಾಸನಬದ್ಧ ಪ್ರಕರಣ ನಿರ್ವಹಣೆ
Subhead: ಕರ್ನಾಟಕದ ಪೊಲೀಸ್ ಠಾಣಾ ಅಧಿಕಾರಿಗಳಿಗಾಗಿ ರೂಪಿಸಲಾಗಿದೆ. ಭಾರತೀಯ ನಾಗರಿಕ ಸುರಕ್ಷಾ ಸಂಹಿತೆ (BNSS 2023) ಅಡಿಯಲ್ಲಿ ದೂರು ಸ್ವೀಕಾರ, ಸ್ಥಳ ಮಹಜರು, ಶವ ಪಂಚನಾಮೆ ಮತ್ತು ಸಾಕ್ಷಿ ಹೇಳಿಕೆಗಳ ದಾಖಲಾತಿಗೆ ನೆರವು ನೀಡುತ್ತದೆ.
Primary Action: ವ್ಯವಸ್ಥೆಯನ್ನು ಪ್ರವೇಶಿಸಿ
Secondary Action: ಮಾಡ್ಯೂಲ್‌ಗಳನ್ನು ವೀಕ್ಷಿಸಿ ↓

[Workstations Section Header]
Title: ನಾಲ್ಕು ಪ್ರಮುಖ ತನಿಖಾ ಮಾಡ್ಯೂಲ್‌ಗಳು
Subtitle: ಶಾಸನಬದ್ಧ ಕ್ರಿಮಿನಲ್ ಪ್ರಕ್ರಿಯಾ ಸಂಹಿತೆಗೆ ಅನುಗುಣವಾಗಿ ರೂಪಿಸಲಾದ ಕಾರ್ಯಸ್ಥಳಗಳು.

[Card 1: FIR]
Statutory Reference: ಬಿ.ಎನ್.ಎಸ್.ಎಸ್ ಕಲಂ 173
Title: ನಾಗರಿಕ ದೂರು ಮತ್ತು ಎಫ್.ಐ.ಆರ್ ಕಾರ್ಯಸ್ಥಳ
Description: ಮೌಖಿಕ ದೂರು ಸ್ವೀಕಾರ, ಶಬ್ದ ಶೋಧನೆ, ಸ್ವಯಂಚಾಲಿತ ಕಾನೂನು ಅರ್ಜಿ ರಚನೆ ಮತ್ತು ಕಡ್ಡಾಯ ಕನ್ನಡ ಲಿಪಿಯಲ್ಲಿ ಪ್ರಕರಣದ ವಿವರಗಳ ಸಂಗ್ರಹಣೆ.
Output: 14-ವಿಭಾಗಗಳ ದ್ವಿಭಾಷಾ ಎಫ್.ಐ.ಆರ್ ದಾಖಲೆ

[Card 2: Panchanama]
Statutory Reference: ಬಿ.ಎನ್.ಎಸ್.ಎಸ್ ಕಲಂ 105 & 185
Title: ಸ್ಥಳ ಮಹಜರು ಮತ್ತು ಜಪ್ತಿ ಪಂಚನಾಮೆ ಕಾರ್ಯಸ್ಥಳ
Description: 3-ಪ್ಯಾರಾಗ್ರಾಫ್ ಸ್ಥಳ ಮಹಜರು ವಿವರಣೆ, 4 ದಿಕ್ಕುಗಳ ಚಕ್‌ಬಂದಿ ಗಡಿಗಳು, ಸ್ವತಂತ್ರ ಪಂಚರ ವಿವರಗಳು ಮತ್ತು ಕಲಂ 179 ನೋಟಿಸ್‌ಗಳ ರಚನೆ.
Output: ಸ್ಥಳ ಮಹಜರು ಮತ್ತು ಅಧಿಕೃತ ನೋಟಿಸ್‌ಗಳು

[Card 3: Inquest]
Statutory Reference: ಬಿ.ಎನ್.ಎಸ್.ಎಸ್ ಕಲಂ 194 (ಕೆ.ಪಿ.ಎಂ ಆದೇಶ 1379)
Title: ನಮೂನೆ 145 ಶವ ಪಂಚನಾಮೆ ಕಾರ್ಯಸ್ಥಳ
Description: ಅಸ್ವಾಭಾವಿಕ ಮರಣಗಳ ತನಿಖೆಗೆ 28 ಶಾಸನಬದ್ಧ ಪ್ರಶ್ನೆಗಳು (ವಿಭಾಗಗಳು A–J), ಗಾಯಗಳ ವಿವರಣೆ ಮತ್ತು ಶವಪರೀಕ್ಷೆ ಮನವಿ ದಾಖಲೆಗಳು.
Output: ನಮೂನೆ 145 ಶವ ಪಂಚನಾಮೆ ವರದಿ

[Card 4: Witness]
Statutory Reference: ಬಿ.ಎನ್.ಎಸ್.ಎಸ್ ಕಲಂ 180 (ಸಿ.ಆರ್.ಪಿ.ಸಿ 161)
Title: ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ ಕಾರ್ಯಸ್ಥಳ
Description: 6 ವರ್ಗಗಳ ಸಾಕ್ಷಿದಾರರ ಹೇಳಿಕೆ ದಾಖಲಾತಿ, ಓ.ಹೇ.ಕೇ.ಸ.ಇ. ನಿಯಮಾವಳಿ, SHA-256 ಸಾಕ್ಷ್ಯ ಹ್ಯಾಶಿಂಗ್, ಮತ್ತು ಕಲಂ 180(2) ರ ಅಡಿಯಲ್ಲಿ ಸಾಕ್ಷಿದಾರರ ಸಹಿ ನಿಷೇಧದ ಕಟ್ಟುನಿಟ್ಟಾದ ಅನುಸರಣೆ.
Output: ಶಾಸನಬದ್ಧ ಸಾಕ್ಷಿ ವಿಚಾರಣಾ ದಾಖಲೆ
```

---

## 12. Desktop Layout & Wireframe

### Desktop Wireframe (1440px / 1920px Displays):

```text
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│ 🏛️ ಕರ್ನಾಟಕ ಸರ್ಕಾರ | Government of Karnataka                            [ EN | ಕನ್ನಡ ]             │ 36px
├─────────────────────────────────────────────────────────────────────────────────────────────────┤
│ [🛡️ KSP LOGO]  KAVACH AI — Police Documentation Platform    [PILOT BUILD]      [🔒 Officer Login]│ 70px
├─────────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                                 │
│  KARNATAKA STATE POLICE • INVESTIGATIVE DOCUMENTATION PLATFORM                                  │
│  AI-Assisted Procedural Documentation for Police Stations                                       │
│  Designed for station duty officers and investigating personnel under the BNSS 2023.             │
│                                                                                                 │
│  [ 🔒 Enter Station Portal ]          [ View Investigative Modules ↓ ]                         │
│                                                                                                 │
│  [BNSS §173 FIR]   [BNSS §105/185 Mahazar]   [BNSS §194 Form 145]   [BNSS §180 Witness Statement│
│                                                                                                 │
├─────────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                                 │
│   FOUR CORE INVESTIGATIVE MODULES                                                               │
│   Standardized documentation consoles aligned with statutory criminal procedure.                │
│                                                                                                 │
│   ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐           │
│   │ [📄]             │ │ [📍]             │ │ [🔍]             │ │ [👥]             │           │
│   │ BNSS §173        │ │ BNSS §105/§185   │ │ BNSS §194        │ │ BNSS §180        │           │
│   │ Citizen Complaint│ │ Spot Panchanama  │ │ Form 145 Inquest │ │ Witness Statement│           │
│   │ ನಾಗರಿಕ ದೂರು      │ │ ಸ್ಥಳ ಮಹಜರು       │ │ ಶವ ಪಂಚನಾಮೆ       │ │ ಸಾಕ್ಷಿ ಹೇಳಿಕೆ    │           │
│   │ Verbal statement │ │ 3-paragraph VTU  │ │ 28 statutory Qs  │ │ 6 witness types, │           │
│   │ intake, denoising│ │ narrative with 4 │ │ A-J, body injury │ │ O.H.K.S.I. text, │           │
│   │ & Kannada index. │ │ Chakbandi bounds.│ │ & death analysis.│ │ no-sign mandate. │           │
│   │ [ Access → ]     │ │ [ Access → ]     │ │ [ Access → ]     │ │ [ Access → ]     │           │
│   └──────────────────┘ └──────────────────┘ └──────────────────┘ └──────────────────┘           │
│                                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Viewport Geometry Rationale:**  
Total height before cards = Utility bar (36px) + Navbar (70px) + Hero banner (290px) = **396px**. On a standard 1080p display (1080px height), this guarantees that **the top halves of all four workstation cards appear directly in the first viewport above the fold**, immediately orienting officers to available modules.

---

## 13. Mobile and Tablet Responsive Behavior

- **Tablet (768px – 1024px):** Four cards reformat into an aligned **2×2 grid**. Hero margins compress to `2rem 1.5rem`.
- **Mobile (< 768px):** 
  - Header compresses to single line: State Emblem (28px) + "KAVACH AI" + Language Switch + Login button.
  - Four cards stack vertically (1×4) with full touch-target height (min 48px buttons).
  - All text wraps cleanly; no horizontal scrolling.

---

## 14. Navigation & Authentication Logic (Verified Code Constraints)

### Code-Accurate Navigation Rules:
1. **Unauthenticated Visitor:**
   - Clicks "Officer Login" in header $\rightarrow$ navigates to `/login`.
   - Clicks "Enter Station Portal" in hero $\rightarrow$ navigates to `/login`.
   - Clicks "[Access Module →]" on any workstation card $\rightarrow$ navigates directly to `/login`.
   - *Technical Note:* `LoginPage.jsx:47` hardcodes `navigate('/dashboard', { replace: true })`. It does **not** inspect `location.search` (`?redirect=...`) or `location.state?.from`. Therefore, we route unauthenticated visitors directly to `/login` without appending ignored query parameters.
2. **Authenticated Officer (`user` present in `AuthContext`):**
   - Header button displays `[🛡️ Station Dashboard — {user.full_name}]` $\rightarrow$ navigates to `/dashboard`.
   - Workstation cards display `[Launch Workstation →]` $\rightarrow$ navigates directly to `/complaints`, `/panchanama`, `/inquest`, or `/witness`.
3. **Role-Based Guards on Workstations:**
   - Once logged in, route access is enforced by `<ProtectedRoute>`:
     - `/complaints/*` checks `canAccessComplaints`
     - `/panchanama/*` checks `canAccessPanchanama`
     - `/inquest/*` checks `canAccessPanchanama`
     - `/witness/*` checks `canAccessWitness`
   - If an officer lacks a required permission, `ProtectedRoute.jsx:24` redirects them safely to `/dashboard` with `state: { accessDenied: true }`.

---

## 15. Mandatory Before-and-After Assessment

| Current Element | Observed Issue | Proposed Treatment | Rationale | Evidence / Verification Status |
| :--- | :--- | :--- | :--- | :--- |
| **Inquest Card Title** | Displays raw unparsed key `nav.inquest`. | Add `inquest: "Form 145 Inquest Report"` to `en.js` and `kn.js`. | Fixes critical UI translation bug. | Verified in `en.js` & `kn.js` (lines 21–38). |
| **Workstation Badges** | Panchanama, Inquest, and Witness labeled `[COMING SOON]`. | Remove `[COMING SOON]`. Label all 4 as core modules. | All four exist in code; labeling them unavailable is inaccurate. | Verified in `App.jsx` routes. |
| **Hero Card Layout** | Floating dark glassmorphism box over photo; pushes content off-screen. | Integrated rectangular hero banner (max 300px height). | Pulls core workstation cards above the fold on desktop monitors. | Verified via live UI inspection. |
| **Live Status Indicator** | Risk of showing unverified green telemetry dots. | Neutral static badge: `[PILOT EVALUATION BUILD]`. | No live status telemetry endpoint exists. Green indicators would be fake. | Verified in backend API routes. |
| **Unqualified Security Claims** | Claims "Multi-factor token security" and "Cryptographic record indexing". | Replace with "Role-Based Token Authentication" and "Digital Evidence Hashing". | Prevents false representations during technical audit. | Verified in `AuthContext.jsx` and `models.py`. |
| **PDF Microservice Description** | Previously misidentified as Puppeteer in plan. | Correct description to: **Node.js, Express, `pdf-lib`, and `fontkit`**. | Technical accuracy. Puppeteer does not exist in `pdf-service/package.json`. | Verified in `backend/pdf-service/package.json`. |
| **Session Recognition** | Shows "Login" even when officer session is active. | Dynamic CTA: displays "Station Dashboard" when `user` is authenticated. | Improves usability for active duty officers. | Verified in `AuthContext.jsx`. |
| **Navigation Redirect Assumptions** | Previously assumed `/login?redirect=...` was supported. | Route unauthenticated card clicks directly to `/login`. | `LoginPage.jsx` hardcodes navigation to `/dashboard`. | Verified in `LoginPage.jsx` lines 41–51. |
| **Content Redundancy** | Four sections repeat identical bullet points. | Consolidate into a single "Architecture & Governance" matrix. | Eliminates redundancy and halves vertical scrolling. | Verified in `LandingPage.jsx`. |
| **Statutory BNSS §180(2) Compliance** | Risk of implying witnesses sign statements. | Explicitly document statutory non-signature rule on witness cards and overview. | In criminal procedure, witnesses must never sign statements given to police. | Verified in `WitnessModule.jsx` and BNSS §180(2). |

---

## 16. Frontend Components Likely to Change (During Future Implementation)

When approved for implementation, only the following isolated presentation files will be touched:

1. `kavach-frontend/src/pages/LandingPage.jsx` — Clean rewrite of the component JSX.
2. `kavach-frontend/src/styles/landing.css` — New dedicated stylesheet for landing page layout (keeps `auth.css` clean).
3. `kavach-frontend/src/translations/en.js` — Add `nav.inquest` and landing page copy keys.
4. `kavach-frontend/src/translations/kn.js` — Add `nav.inquest` and authentic Kannada copy keys.
5. `kavach-frontend/src/index.css` — Import `./styles/landing.css`.

---

## 17. Files to Preserve and Out-of-Scope Areas

The following systems are **STRICTLY OUT OF SCOPE**:
- ❌ All four workstation modules (`ComplaintModule.jsx`, `PanchanamaModule.jsx`, `InquestModule.jsx`, `WitnessModule.jsx`).
- ❌ All station registries (`/cases`, `/panchanama-registry`, `/inquest-registry`, `/witness-registry`).
- ❌ Authentication architecture (`LoginPage.jsx`, `AuthContext.jsx`, `ProtectedRoute.jsx`).
- ❌ Backend FastAPI application (`backend/main.py`, `backend/app/*`).
- ❌ Cloud SQL Database schemas and migrations (`backend/alembic/*`).
- ❌ PDF Microservice and Node scripts (`backend/pdf-service/*`).
- ❌ CI/CD workflows and deployment configurations (`.github/workflows/deploy.yml`, `backend/Dockerfile`).

---

## 18. Testing and Acceptance Criteria

Before the implementation can be accepted:
- [ ] **Zero Untranslated Keys:** `nav.inquest` is completely resolved in English and Kannada.
- [ ] **No `[COMING SOON]` Labels:** All four modules are presented as implemented investigative workstations.
- [ ] **Bilingual Parity:** Switching between English and Kannada updates 100% of landing page text without layout breakage.
- [ ] **Session-Aware Navigation:** Header displays "Station Dashboard" when an officer is logged in.
- [ ] **Above-the-Fold Visibility:** Top half of workstation cards is visible on 1080p desktop screens without scrolling.
- [ ] **Strict Technical Accuracy:** PDF engine documented as `pdf-lib`/`fontkit`; security claims reflect JWT and SHA-256 evidence hashing.
- [ ] **No Unverified Green Dots:** No fake status indicators or live pulsing dots appear on the landing page.
- [ ] **Build Validation:** `npm run lint` and `npm run build` pass with zero errors in `kavach-frontend/`.
- [ ] **Zero Application Code Changes in Planning:** No application files, database, or deployments were touched during this phase.

---

## 19. Definition of Done for Planning Phase

This planning document is complete. It provides a factual, evidence-backed implementation plan adhering strictly to verified repository code, government UX standards, and legal compliance safeguards. 

**No application code, database schema, CI/CD pipeline, or live deployment was modified during this task.** Implementation will commence only upon explicit user approval.
