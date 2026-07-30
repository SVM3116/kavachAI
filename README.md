# 🛡️ Kavach AI — Official Police Documentation Platform (v2.2.0)
### *AI-Powered Police Station Governance, Automated Speech-to-Text Complaint Registry & Multi-Lingual FIR Processing System*

[![Version: 2.2.0](https://img.shields.io/badge/Version-2.2.0_Production-blue.svg)](https://ksp.karnataka.gov.in)
[![License: Proprietary](https://img.shields.io/badge/License-Government_Internal-blue.svg)](https://ksp.karnataka.gov.in)
[![Python: 3.10+](https://img.shields.io/badge/Python-3.10%2B-green.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100%2B-009688.svg)](https://fastapi.tiangolo.com/)
[![React: 18](https://img.shields.io/badge/React-18-61DAFB.svg)](https://reactjs.org/)
[![AI Engine: Google Gemini 3.5 Flash](https://img.shields.io/badge/AI_Engine-Gemini_3.5_Flash-4285F4.svg)](https://deepmind.google/technologies/gemini/)
[![GCP Region: asia-south1 Mumbai](https://img.shields.io/badge/GCP_Region-asia--south1_Mumbai-orange.svg)](https://cloud.google.com/run)

---

## 📌 Executive Summary

**Kavach AI** is a state-of-the-art, AI-powered police station governance platform engineered specifically for the **Karnataka State Police (KSP)**. The platform modernizes citizen complaint intake at police stations by transforming verbal audio statements—spoken in **Kannada or English**—into structured, formal, and legally compliant police complaint petitions and registration documents.

### 🌟 Problems Kavach AI Solves:
1. **Verbal-to-Written Discrepancies**: Citizens often struggle to write formal legal complaints in structured police Kannada or English. Kavach AI captures verbal recordings directly and synthesizes formal legal petitions automatically.
2. **High Background Noise in Police Stations**: Ambient station noise, traffic, and crowd chatter degrade audio recordings. Kavach AI integrates **DeepFilterNet 3**, a neural network noise-suppression engine, to produce pristine audio.
3. **Manual Administrative Bottlenecks**: Duty officers spend significant time manually drafting complaints. Kavach AI reduces complaint processing time from **45 minutes to under 3 minutes**.
4. **Bilingual Documentation Requirements**: Automatically translates and formats complaint records between **Kannada** and **English**.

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
        FastApiGateway -->|Audio Noise Reduction| DeepFilter[DeepFilterNet 3 Rust Engine]
        FastApiGateway -->|Speech Recognition & Synthesis| GeminiAI[Google Gemini AI Engine]
        FastApiGateway -->|PDF Generation Router| PDFService[Node.js PDF-Lib Microservice]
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
- **JWT Session Security**: Stateless RS256 JSON Web Tokens with configurable expiration.

### 🎙️ 2. Audio Processing & Speech-to-Text Pipeline
- **Realtime Microphone Capture**: Record verbal statements directly in station environments via browser Web Audio API.
- **Pre-recorded File Upload**: Supports `MP3`, `WAV`, `M4A`, `OGG`, and `FLAC` audio files (up to 100MB).
- **DeepFilterNet 3 Noise Cancellation**: Rust-based neural network engine running with **4-thread RAYON parallel processing** to strip ambient noise.
- **Sticky Audio Player**: Persistent audio control bar allowing officers to listen to statement audio while editing forms.

### 🤖 3. AI-Powered Complaint Legal Synthesis
- **Kannada & English Automatic Speech Recognition (ASR)**: High-accuracy transcription of spoken statements.
- **Formal Petition Synthesizer**: Converts raw conversational transcripts into formal Karnataka Police complaint letters complete with legal headers (`ಮಾನ್ಯ ಠಾಣಾಧಿಕಾರಿಗಳು...`), complainant details, incident facts, and legal petitions.
- **Automatic Incident Classification**: Classifies complaints by nature (e.g., Theft, Assault, Cyber Fraud, Missing Person, Property Dispute).

### 📄 4. Official Bilingual PDF Generation
- **Microservice PDF Engine**: Powered by Node.js and `pdf-lib`.
- **Unicode Kannada Font Integration**: Embedded official **Nudi Unicode** (`NudiUni01e.ttf`) and **Noto Sans Kannada** fonts for clean Kannada typography.
- **Official Government Branding**: Embedded Karnataka State Police logo, State Motto emblem, digital signature placeholders, and officer signature blocks.

### 📊 5. Station Control Room Dashboard & Registry
- **Analytics Overview**: Station case metrics, weekly registration trends, and incident categorization.
- **Interactive Complaint Registry**: Filterable directory of all station cases with search by Case Reference Number, Complainant Name, or Incident Type.
- **Case Edit Grants**: System Inspectors can issue temporary edit permissions to subordinate officers for case record updates.

### 🌐 6. Native Bilingual UI System
- **Dynamic Language Toggle**: Instant toggle between **English** and **Kannada (`ಕನ್ನಡ`)** across all screens, buttons, tables, and navigation elements.

---

## 💻 Technology Stack

| Layer | Technology | Version / Specification |
| :--- | :--- | :--- |
| **Frontend Framework** | **React 18** | SPA built with `Vite 8.1`, React Router v6, Lucide React |
| **Frontend Styling** | **Vanilla CSS3** | Custom HSL-tailored Navy/Saffron dark-mode design system |
| **Backend Engine** | **FastAPI** | Python 3.10+, Uvicorn ASGI Server, AsyncIO |
| **Database ORM** | **SQLAlchemy 2.0** | PostgreSQL 15+ Async Engine, AsyncPG driver |
| **Audio Processing** | **DeepFilterNet 3** | Compiled Rust Engine (`RAYON_NUM_THREADS="4"`), PyDub, FFmpeg |
| **AI / ASR Engine** | **Google Gemini AI** | Native REST client for speech-to-text and legal synthesis |
| **PDF Microservice** | **Node.js + Express** | `pdf-lib`, `fontkit`, Unicode font embedding |
| **Cloud Infrastructure** | **Google Cloud Platform** | Cloud Run, Cloud SQL PostgreSQL, Cloud Storage, Secret Manager |

---

## 📂 Exhaustive Project Directory Structure

```text
KavachAI/
├── .gitignore                   # Root Git exclusion rules
├── README.md                    # Official Project Documentation
├── run.bat                      # Local Windows startup script
├── backend/
│   ├── Dockerfile               # Backend Cloud Run Containerization
│   ├── alembic.ini              # Database migration configuration
│   ├── main.py                  # FastAPI Application Entrypoint
│   ├── requirements.txt         # Python Dependencies
│   ├── run.py                   # ASGI Server Launcher
│   ├── app/
│   │   ├── api/v1/              # API Routers
│   │   │   ├── auth_cases.py    # Authentication, Station Setup & User CRUD API
│   │   │   ├── complaint.py     # Audio Preprocessing, Transcription & FIR API
│   │   │   ├── meta.py          # District & Rank Metadata Lookup API
│   │   │   └── otp_router.py    # Email & Mobile Verification Router
│   │   ├── core/                # Core Configuration
│   │   │   ├── config.py       # Global Env Settings
│   │   │   ├── database.py     # SQLAlchemy Async Session Factory
│   │   │   ├── security.py     # Password Hashing & JWT Processing
│   │   │   └── storage.py      # Storage Path Resolvers
│   │   └── models/
│   │       └── models.py       # PostgreSQL SQLAlchemy Database Models
│   ├── audio/
│   │   └── processor.py        # DeepFilterNet 3 Rust Engine Noise Removal Pipeline
│   ├── bin/
│   │   ├── deep-filter.exe     # DeepFilterNet 3 Executable Binary
│   │   └── ffmpeg.exe          # Audio Conversion Binary
│   ├── fonts/                  # Unicode Fonts for PDF Generation
│   │   ├── NotoSansKannada-Regular.ttf
│   │   └── NudiUni01e.ttf
│   ├── pdf-service/            # Node.js PDF Generation Service
│   │   ├── index.js            # Express Server Entrypoint
│   │   └── generators/
│   │       ├── complaintLetterPdf.js
│   │       └── complaintRegistrationPdf.js # FIR Registration PDF Generator
│   └── services/
│       ├── complaint_letter_service.py # Gemini Legal Petition Synthesizer
│       ├── gemini_service.py   # Google Gemini API Client
│       └── translation_service.py     # Kannada-English Translation Service
└── kavach-frontend/
    ├── package.json            # Node.js Package Dependencies
    ├── vite.config.js          # Vite Build Config
    ├── src/
    │   ├── App.jsx             # React Router & Core Route Manager
    │   ├── index.css           # Global Theme & Color Tokens
    │   ├── components/
    │   │   ├── common/         # Selects, Badges, Modals, Loading Screens
    │   │   ├── complaint/      # Audio Capture, Draft Editor, Registration Forms
    │   │   └── layout/         # Dynamic Sidebar, Navbar, Footer
    │   ├── context/
    │   │   ├── AuthContext.jsx # JWT & User State Provider
    │   │   └── LanguageContext.jsx # Global Bilingual State (KN/EN)
    │   ├── pages/
    │   │   ├── ComplaintRegistryPage.jsx # Case Directory & Audit Logs
    │   │   ├── LoginPage.jsx   # KGID Login Screen
    │   │   ├── RegisterPage.jsx# Station Officer Directory
    │   │   └── dashboard/
    │   │       ├── DeveloperPanel.jsx # System Developer Control Panel
    │   │       └── StationDashboard.jsx # Station Inspector Dashboard
    │   └── translations/
    │       ├── en.js           # English Translation Dictionary
    │       └── kn.js           # Kannada Translation Dictionary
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
    participant AI as DeepFilterNet & Gemini AI
    participant PDF as PDF Microservice

    Officer->>SPA: Login using KGID Number & Password
    SPA->>API: POST /api/v1/auth/login
    API-->>SPA: JWT Access Token & Officer Profile
    Officer->>SPA: Open Complaint Module
    Citizen->>Officer: Speak Verbal Complaint Statement
    Officer->>SPA: Record Audio via AudioCapture.jsx
    Officer->>SPA: Click "Clean & Enhance Audio (DeepFilterNet 3)"
    SPA->>AI: POST /preprocess_audio (RAYON 4-Thread Filter)
    AI-->>SPA: Cleaned Voice WAV Audio
    Officer->>SPA: Click "Process Statement"
    SPA->>AI: POST /transcribe (Gemini ASR Engine)
    AI-->>SPA: Raw Verbatim Transcript (Kannada/English)
    Officer->>SPA: Review Transcript & Click "Write Letter"
    SPA->>AI: Synthesize Formal Legal Petition
    AI-->>SPA: Formatted Formal Complaint Letter
    Officer->>SPA: Fill Complainant Particulars & Click "Register Complaint"
    SPA->>API: POST /api/v1/complaint/register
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

### 3. Voice Statement Capture & DeepFilterNet 3 Enhancement
![Audio Capture Mockup](https://raw.githubusercontent.com/KavachAI/kavach-assets/main/screenshots/audio_capture.png)
*Microphone audio recording screen with single-click neural network noise suppression.*

### 4. Interactive Complaint Registry & Case Archive
![Complaint Registry Mockup](https://raw.githubusercontent.com/KavachAI/kavach-assets/main/screenshots/complaint_registry.png)
*Searchable case archive with edit grant status, officer details, and instant PDF download buttons.*

---

## 🛠️ Local Development & Installation Guide

### Prerequisites
- **Python**: `3.10` or higher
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

Kavach AI is containerized for seamless deployment on **Google Cloud Platform (GCP)**:

- **Google Cloud Run**: Serverless container execution for FastAPI backend and Node.js PDF service.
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

## 🔮 Future Development Roadmap

- [x] **Officer Mandatory Email & Mobile Verification (v2.2.0)**: 6-digit Email OTP (via `smtplib`) and Mobile OTP (via Firebase Phone Authentication) during account activation.
- [x] **Hybrid Complainant Verification (v2.2.0)**: Choice between **Mobile OTP Verification** (digital reference `KVCH-VER-YYYYMMDD-XXXX`) and **Manual Signature** (printed ink signature archiving).
- [x] **Draft Auto-Save & Resume Engine (v2.2.0)**: Automatic draft state persistence at every step with 100% data hydration upon resuming.
- [x] **Vertex AI Mumbai Region ASR (v2.2.0)**: Express Mode Google Cloud Console API Key routing directly to `asia-south1` (Mumbai) for `gemini-3.5-flash`.
- [ ] **Meta WhatsApp Cloud API Integration**: Automated post-registration WhatsApp receipt dispatches to complainant mobile numbers.
- [ ] **Statewide Multi-Station Scaling**: Deployment scaling across all Karnataka Police Districts.

---

## 📄 License

This software is **Proprietary & Confidential**. Developed for the **Karnataka State Police (KSP)**. Unauthorized copying, distribution, or modifications are strictly prohibited.

---

## 🤝 Contributors & Acknowledgements

- **Karnataka State Police Project Team**
- **DeepFilterNet 3**: Neural network audio noise suppression framework.
- **FastAPI & React Teams**: High-performance web engine frameworks.
- **Google DeepMind / Gemini**: Advanced multilingual language model API.

---

## 📞 Support & Contact

- **Technical Support**: `kavachai.official.ksp@gmail.com`
- **Internal Portal**: `https://internal.ksp.gov.in`
