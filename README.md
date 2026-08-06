# 🛡️ Kavach AI — Official Police Documentation Platform (v2.2.0)
### *AI-Powered Police Station Governance, Tri-Lingual Speech-to-Text Complaint Registry & FIR Processing System*

[![Version: 2.2.0](https://img.shields.io/badge/Version-2.2.0_Production-blue.svg)](https://ksp.karnataka.gov.in)
[![License: Proprietary](https://img.shields.io/badge/License-Government_Internal-blue.svg)](https://ksp.karnataka.gov.in)
[![Python: 3.11+](https://img.shields.io/badge/Python-3.11%2B-green.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100%2B-009688.svg)](https://fastapi.tiangolo.com/)
[![React: 18](https://img.shields.io/badge/React-18-61DAFB.svg)](https://reactjs.org/)
[![AI Engine: Google Gemini 2.5 Flash](https://img.shields.io/badge/AI_Engine-Gemini_2.5_Flash-4285F4.svg)](https://deepmind.google/technologies/gemini/)
[![GCP Region: asia-south1 Mumbai](https://img.shields.io/badge/GCP_Region-asia--south1_Mumbai-orange.svg)](https://cloud.google.com/run)

---

## 📌 Executive Summary

**Kavach AI** is a state-of-the-art, AI-powered police station governance platform engineered specifically for the **Karnataka State Police (KSP)**. The platform modernizes citizen complaint intake at police stations by transforming verbal audio statements—spoken in **Kannada, English, or Hindi**—into structured, formal, and legally compliant police complaint petitions and registration documents.

### 🌟 Key Problems Kavach AI Solves:
1. **Verbal-to-Written Discrepancies**: Citizens often struggle to write formal legal complaints. Kavach AI captures verbal audio recordings in **Kannada, English, or Hindi** and synthesizes formal legal petitions automatically.
2. **Mandatory Kannada Station Registry**: Regardless of the input transcript language, all extracted case metadata fields are compulsorily extracted and saved in **Kannada script ONLY** (`ಕನ್ನಡ ಲಿಪಿ ಮಾತ್ರ`) for legal station registry compliance.
3. **High Background Noise in Police Stations**: Ambient station noise, traffic, and crowd chatter degrade audio recordings. Kavach AI integrates **DeepFilterNet v0.5.6**, a neural network noise-suppression engine, to produce pristine audio.
4. **Streamlined Direct Station Registration**: Citizen Mobile OTP gating has been removed for frictionless, instant case registration directly at workstation terminals.

---

## 🎯 System Architecture Overview

```mermaid
graph TD
    Officer[KSP Station Officer] -->|React 18 SPA UI| Frontend[kavach-frontend]
    
    subgraph Frontend Architecture
        Frontend -->|Axios REST API| FastApiGateway[FastAPI Engine - Port 8080]
        Frontend -->|Web Audio Streams| AudioProc[Web Audio API Recorder]
    end

    subgraph Backend Microservices
        FastApiGateway -->|KGID Auth & Security| SecurityModule[PyJWT & Bcrypt Security]
        FastApiGateway -->|Audio Noise Reduction| DeepFilter[DeepFilterNet v0.5.6 Engine]
        FastApiGateway -->|Speech Recognition & Synthesis| GeminiAI[Google Gemini 2.5 ASR & Flash Engine]
        FastApiGateway -->|PDF Generation Router| PDFService[Node.js PDF Microservice]
        FastApiGateway -->|Async ORM Engine| CloudSQL[(PostgreSQL Database)]
    end

    subgraph Storage & Cloud Layer
        PDFService -->|Rendered Official PDFs| StorageBucket[Google Cloud Storage]
        DeepFilter -->|Cleaned Audio WAV| StorageBucket
    end
```

---

## ✨ Implemented Core Features

### 🔑 1. Sovereign Police Authentication & RBAC
- **KGID Number Primary Identity**: All police personnel log in using their official **Karnataka Government Insurance Department (KGID) Number** (`KGID-XXXXXXX`).
- **Role-Based Access Control (RBAC)**:
  - **`developer`**: System-wide configuration, police station provisioning, SI admin assignment, and environment diagnostics.
  - **`system_admin` (Station Inspector / SI)**: Personnel account governance, station-level case edit grants, and station analytics.
  - **`station_officer` (Constable / Head Constable / ASI)**: Complaint registration, audio recording, draft generation, and FIR case tracking.
- **JWT Session Security**: Stateless JSON Web Tokens with bcrypt password cryptography.

### 🎙️ 2. Tri-Lingual Audio Processing & Speech Recognition
- **Realtime Microphone Capture**: Record verbal statements directly in station environments via browser Web Audio API.
- **Pre-recorded File Upload**: Supports `MP3`, `WAV`, `M4A`, `OGG`, and `FLAC` audio files (up to 100MB).
- **DeepFilterNet v0.5.6 Noise Cancellation**: Neural network engine running with pre-warmed model weights to strip ambient noise.
- **Tri-Lingual ASR Engine**: High-accuracy speech-to-text recognition in **Kannada, English, and Hindi**.

### 🤖 3. AI Legal Petition Synthesizer & Mandatory Kannada Extraction
- **Tri-Lingual Legal Petition Generator**: Converts raw conversational transcripts into formal complaint letters complete with legal headers, complainant details, incident facts, and legal petitions in **Kannada, English, or Hindi**.
- **Mandatory Kannada Metadata Extraction**: All case metadata fields (`complainantName`, `fatherOrHusbandName`, `address`, `incidentLocation`, `incidentDescription`) are compulsorily extracted in **Kannada script ONLY** (`ಕನ್ನಡ ಲಿಪಿ ಮಾತ್ರ`).
- **Automatic Incident Classification**: Classifies complaints by nature (e.g., Theft, Assault, Cyber Fraud, Missing Person, Property Dispute).

### 📄 4. Official Bilingual PDF Generation
- **Microservice PDF Engine**: Powered by Node.js, `pdf-lib`, and Puppeteer.
- **Unicode Kannada Font Integration**: Embedded official **Nudi Unicode** (`NudiUni01e.ttf`) and **Noto Sans Kannada** fonts for clean typography.
- **Official Government Branding**: Embedded Karnataka State Police logo, State Motto emblem, digital signature placeholders, and officer signature blocks.

### 📊 5. Station Control Room Dashboard & Interactive Registry
- **Draft Auto-Save & Resume Engine**: Seamless draft state persistence and automatic data hydration upon resuming pending complaint registration drafts.
- **Interactive Complaint Registry**: Filterable directory of all station cases with search by Case Reference Number, Complainant Name, or Incident Type.

### 🌐 6. Native Multilingual UI & Public Legal Policies
- **Dynamic Language Toggle**: Instant toggle between **English** and **Kannada (`ಕನ್ನಡ`)** across all screens, navigation bars, tables, and buttons.
- **Public Legal Policy Pages**: Privacy Policy, Terms & Conditions, and Disclaimer pages accessible directly from the Landing Page without login requirements.
- **Responsive TopNavbar & Sidebar**: 3-column flex navbar layout with zero overlap across screen widths, and collapsible sidebar with Lock 🔒 icons for upcoming modules (`Panchanama`, `Witness Statement`, `Inquest Report`).

---

## 💻 Technology Stack

| Layer | Technology | Version / Specification |
| :--- | :--- | :--- |
| **Frontend Framework** | **React 18** | SPA built with `Vite 8.1`, React Router v6, Lucide React |
| **Frontend Styling** | **Vanilla CSS3** | Custom HSL-tailored Navy/Saffron design system |
| **Backend Engine** | **FastAPI** | Python 3.11, Uvicorn ASGI Server, Gunicorn Production Server |
| **Database ORM** | **SQLAlchemy 2.0** | PostgreSQL 15+ Async Engine, AsyncPG driver |
| **Audio Processing** | **DeepFilterNet v0.5.6** | Neural network binary, PyDub, FFmpeg |
| **AI / ASR Engine** | **Google Gemini 2.5 Flash** | Native REST client for speech-to-text and legal synthesis |
| **PDF Microservice** | **Node.js + Express** | `pdf-lib`, `fontkit`, Puppeteer PDF generator |
| **Cloud Infrastructure** | **Google Cloud Platform** | Cloud Run, Cloud SQL PostgreSQL, Cloud Storage, Secret Manager |

---

## 📂 Exhaustive Project Directory Structure

```text
KavachAI/
├── .gitignore                   # Root Git exclusion rules
├── README.md                    # Official Project Documentation
├── backend/
│   ├── Dockerfile               # Production Multi-Stage Dockerfile (Cloud Run)
│   ├── cloudbuild.yaml          # GCP Cloud Build Pipeline Configuration
│   ├── .dockerignore            # Container context exclusions
│   ├── .gcloudignore            # GCP upload exclusions
│   ├── alembic.ini              # Database migration configuration
│   ├── main.py                  # FastAPI Application Entrypoint
│   ├── cleanup_production.py    # Production DB cleanup & seeding script
│   ├── requirements.txt         # Python Dependencies
│   ├── app/
│   │   ├── api/v1/              # API Routers
│   │   │   ├── auth_cases.py    # Auth, Station Setup & User CRUD API
│   │   │   ├── complaint.py     # Audio Preprocessing, Transcription & FIR API
│   │   │   ├── meta.py          # District & Rank Metadata Lookup API
│   │   │   └── otp_router.py    # Email Verification Router
│   │   ├── core/                # Core Configuration
│   │   │   ├── config.py        # Global Env Settings
│   │   │   ├── database.py      # SQLAlchemy Async Session Factory
│   │   │   ├── security.py      # Password Hashing & JWT Processing
│   │   │   └── storage.py       # Storage Path Resolvers
│   │   └── models/
│   │       └── models.py        # PostgreSQL SQLAlchemy Database Models
│   ├── audio/
│   │   └── processor.py         # DeepFilterNet v0.5.6 Audio Cleaning Pipeline
│   ├── config/
│   │   └── prompts.py           # Gemini Tri-Lingual System Prompts
│   ├── fonts/                   # Unicode Fonts for PDF Generation
│   │   ├── NotoSansKannada-Regular.ttf
│   │   └── NudiUni01e.ttf
│   ├── pdf-service/             # Node.js PDF Generation Microservice
│   │   ├── index.js             # Express Server Entrypoint
│   │   ├── package.json         # PDF Service Dependencies
│   │   └── generators/
│   │       ├── complaintLetterPdf.js
│   │       └── complaintRegistrationPdf.js
│   ├── services/
│   │   ├── complaint_letter_service.py # Gemini Legal Petition Synthesizer
│   │   ├── gemini_service.py    # Google Gemini API Client
│   │   └── translation_service.py # Translation & Extraction Service
│   └── static/                  # Production Bundled React SPA Assets
└── kavach-frontend/             # React 18 SPA Source Code
    ├── package.json             # Node.js Package Dependencies
    ├── vite.config.js           # Vite Build Config
    ├── src/
    │   ├── App.jsx              # React Router & Public/Protected Route Manager
    │   ├── main.jsx             # React App Mounting Entrypoint
    │   ├── index.css            # Global Theme & Color Tokens
    │   ├── components/
    │   │   ├── common/          # Selects, Badges, Modals, Loading Screens
    │   │   ├── complaint/       # Audio Capture, Draft Editor, Registration Forms
    │   │   └── layout/          # Dynamic Sidebar, Navbar, Footer
    │   ├── context/
    │   │   ├── AuthContext.jsx  # JWT & User State Provider
    │   │   └── LanguageContext.jsx # Global Multilingual State (KN/EN)
    │   ├── pages/
    │   │   ├── ComplaintRegistryPage.jsx # Case Directory & Audit Logs
    │   │   ├── LandingPage.jsx  # Public Workstation Landing Page
    │   │   ├── LoginPage.jsx    # KGID Login Screen
    │   │   ├── RegisterPage.jsx # Station Officer Directory
    │   │   ├── PrivacyPolicyPage.jsx # Public Privacy Policy
    │   │   ├── TermsPage.jsx    # Public Terms & Conditions
    │   │   ├── DisclaimerPage.jsx # Public Disclaimer
    │   │   └── dashboard/
    │   │       ├── DeveloperPanel.jsx # System Developer Control Panel
    │   │       └── StationDashboard.jsx # Station Inspector Dashboard
    │   ├── styles/              # Layout, TopNavbar, Sidebar & Component CSS
    │   └── translations/
    │       ├── en.js            # English Translation Dictionary
    │       └── kn.js            # Kannada Translation Dictionary
```

---

## 🔄 End-to-End Operational Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Officer as Station Duty Officer
    actor Citizen as Complainant
    participant SPA as React 18 SPA
    participant API as FastAPI Backend
    participant AI as DeepFilterNet & Gemini 2.5
    participant PDF as PDF Microservice

    Officer->>SPA: Login using KGID Number & Password
    SPA->>API: POST /api/v1/auth/login
    API-->>SPA: JWT Access Token & Officer Profile
    Officer->>SPA: Open Complaint Module
    Citizen->>Officer: Speak Verbal Complaint (Kannada / English / Hindi)
    Officer->>SPA: Record Audio via AudioCapture.jsx
    Officer->>SPA: Click "Clean & Enhance Audio"
    SPA->>AI: POST /preprocess_audio (DeepFilterNet v0.5.6)
    AI-->>SPA: Cleaned Voice WAV Audio
    Officer->>SPA: Click "Process Statement"
    SPA->>AI: POST /transcribe (Gemini 2.5 ASR Engine)
    AI-->>SPA: Raw Verbatim Transcript
    Officer->>SPA: Review Transcript & Click "Write Letter"
    SPA->>AI: Synthesize Formal Legal Petition (Kannada / English / Hindi)
    AI-->>SPA: Formatted Legal Petition Letter
    Officer->>SPA: Fill Complainant Particulars (Mandatory Kannada Extraction)
    SPA->>API: POST /api/v1/complaint/register (Register Complaint)
    API->>PDF: Generate Official Complaint PDF
    PDF-->>Officer: Printable PDF & FIR Record Archived in Registry
```

---

## 🖼️ Application Screenshots & Interface Mockups

### 1. Officer KGID Login Portal
![LoginPage Mockup](https://raw.githubusercontent.com/KavachAI/kavach-assets/main/screenshots/login_page.png)
*Sovereign internal login for Karnataka State Police personnel using KGID Number (`KGID-XXXXXXX`).*

### 2. Police Station Control Dashboard
![Station Dashboard Mockup](https://raw.githubusercontent.com/KavachAI/kavach-assets/main/screenshots/dashboard.png)
*Station Inspector analytics panel showing registered cases, weekly trends, and incident breakdowns.*

### 3. Voice Statement Capture & DeepFilterNet Enhancement
![Audio Capture Mockup](https://raw.githubusercontent.com/KavachAI/kavach-assets/main/screenshots/audio_capture.png)
*Microphone audio recording screen with single-click neural network noise suppression.*

### 4. Interactive Complaint Registry & Case Archive
![Complaint Registry Mockup](https://raw.githubusercontent.com/KavachAI/kavach-assets/main/screenshots/complaint_registry.png)
*Searchable case archive with edit grant status, officer details, and instant PDF download buttons.*

---

## 🛠️ Local Development & Installation Guide

### Prerequisites
- **Python**: `3.11` or higher
- **Node.js**: `18.x` or higher
- **PostgreSQL**: `15.x` or higher
- **FFmpeg**: Installed and accessible in system `PATH`

### 1. Clone Repository
```bash
git clone https://github.com/your-org/KavachAI.git
cd KavachAI
```

### 2. Backend Setup
```bash
cd backend
python -m venv venv
# On Windows:
venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
```

### 3. Frontend Setup
```bash
cd ../kavach-frontend
npm install
```

### 4. Running Backend & Frontend
- **Backend ASGI Server**:
  ```bash
  cd backend
  python run.py
  ```
  *Server starts at `http://localhost:8080` (OpenAPI Docs at `http://localhost:8080/docs`).*

- **Frontend Development Server**:
  ```bash
  cd kavach-frontend
  npm run dev
  ```
  *Application starts at `http://localhost:5173`.*

---

## 🔑 Environment Variables Configuration (`.env.example`)

### Backend Environment Variables (`backend/.env`)
```env
# Application Settings
APP_NAME=KavachAI
ENVIRONMENT=development
DEBUG=True
PORT=8080

# Database Configuration
DATABASE_URL=postgresql+asyncpg://postgres:password@localhost:5432/kavachai_db

# Security & Tokens
SECRET_KEY=your-super-secret-rsa-or-jwt-signing-key-here
ACCESS_TOKEN_EXPIRE_MINUTES=480

# AI Service Credentials
GEMINI_API_KEY=your-google-gemini-api-key-here

# Storage Paths
STORAGE_DIR=storage/media

# PDF Service
PDF_SERVICE_URL=http://localhost:3000
```

### Frontend Environment Variables (`kavach-frontend/.env`)
```env
VITE_API_BASE_URL=http://localhost:8080
```

---

## 🚀 Cloud Deployment Architecture (GCP)

Kavach AI is containerized for seamless single-command deployment on **Google Cloud Platform (GCP)**:

### Single Command Cloud Build Deployment:
```bash
gcloud builds submit --config=backend/cloudbuild.yaml .
```

- **Google Cloud Run**: Serverless container execution for FastAPI backend, React SPA, and Node.js PDF service on port 8080 (`asia-south1`).
- **Google Cloud SQL**: High-availability managed PostgreSQL 15 database.
- **Google Cloud Storage**: Persistent object storage for cleaned WAV audio files and rendered PDFs.
- **Google Cloud Secret Manager**: Secure storage for database passwords and Gemini API keys.

---

## 🔒 Security & Privacy Controls

1. **Strict KGID Enforcement**: Primary key lookup and authentication bound exclusively to permanent government KGID Numbers.
2. **Password Cryptography**: Passwords salted and hashed using **Bcrypt**.
3. **Stateless JWT Tokens**: Session authorization enforced via JWT tokens carrying officer role claims.
4. **Data Isolation**: Multi-station schema separation with strict SQL query isolation per station code.

---

## 🔮 Roadmap & Release Milestones

- [x] **Tri-Lingual Speech & Legal Petition Engine (v2.2.0)**: Speech recognition and legal complaint synthesis in **Kannada, English, and Hindi**.
- [x] **Mandatory Kannada Metadata Extraction (v2.2.0)**: Automatic translation and field extraction in Kannada script ONLY for station registry compliance.
- [x] **Streamlined Direct Workstation Registration (v2.2.0)**: Removal of citizen Mobile OTP gating for instant workstation case creation.
- [x] **Draft Auto-Save & Resume Engine (v2.2.0)**: Automatic draft state persistence at every step with 100% data hydration upon resuming.
- [x] **Public Legal Policy Pages (v2.2.0)**: Unrestricted public access to Privacy Policy, Terms & Conditions, and Disclaimer pages.
- [ ] **Meta WhatsApp Cloud API Integration**: Automated post-registration WhatsApp receipt dispatches to complainant mobile numbers.
- [ ] **Statewide Multi-Station Scaling**: Deployment scaling across all Karnataka Police Districts.

---

## 📄 License

This software is **Proprietary & Confidential**. Developed for the **Karnataka State Police (KSP)**. Unauthorized copying, distribution, or modifications are strictly prohibited.

---

## 🤝 Contributors & Acknowledgements

- **Karnataka State Police Project Team**
- **DeepFilterNet v0.5.6**: Neural network audio noise suppression framework.
- **FastAPI & React Teams**: High-performance web engine frameworks.
- **Google DeepMind / Gemini**: Advanced multilingual language model API.

---

## 📞 Support & Contact

- **Technical Support**: `kavachai.official.ksp@gmail.com`
- **Internal Portal**: `https://internal.ksp.gov.in`
