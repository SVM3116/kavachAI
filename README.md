# 🛡️ Kavach AI — Sovereign Police Station Governance Platform
### *AI-Powered Police Workstations: Bilingual FIR Registration (BNSS §173), Crime Scene Panchanama (BNSS §105/§185), Form 145 Dead Body Inquest Report (BNSS §194) & Witness Statement Workstation (BNSS §180 / CrPC §161)*

[![Platform Version](https://img.shields.io/badge/Platform_Version-3.0.0_Enterprise-003366.svg)](https://ksp.karnataka.gov.in)
[![Statutory Compliance](https://img.shields.io/badge/Statutory_Compliance-BNSS_|_BNS_|_BSA_2023-FF6600.svg)](https://ksp.karnataka.gov.in)
[![Python: 3.11+](https://img.shields.io/badge/Python-3.11%2B-green.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100%2B-009688.svg)](https://fastapi.tiangolo.com/)
[![React: 18](https://img.shields.io/badge/React-18-61DAFB.svg)](https://reactjs.org/)
[![AI Engine: Gemini](https://img.shields.io/badge/AI_Engine-Gemini_2.5_Flash-4285F4.svg)](https://deepmind.google/technologies/gemini/)
[![Audio Denoising](https://img.shields.io/badge/Audio_Denoising-DeepFilterNet_v0.5.6-success.svg)](https://github.com/Rikorose/DeepFilterNet)
[![GCP Region: asia-south1](https://img.shields.io/badge/GCP_Region-asia--south1_Mumbai-orange.svg)](https://cloud.google.com/run)

---

## 📌 Executive Summary

**Kavach AI** is a sovereign, secure, enterprise-grade police documentation and investigative workstation platform engineered specifically for the **Karnataka State Police (KSP)**. The platform modernizes core station-level criminal procedure by translating verbal statements, scene dictations, and witness testimonies into legally binding, statutory documentation under the **Bharatiya Nagarik Suraksha Sanhita (BNSS) 2023**, **Bharatiya Nyaya Sanhita (BNS) 2023**, and the **Karnataka Police Manual (KPM)**.

Kavach AI is architected around **Four Sovereign Investigative Pillars**:
1. **Citizen Complaint & Bilingual FIR Workstation (BNSS §173)**: Transforms spoken complaints in Kannada, English, or Hindi into structured 14-section formal FIR records with mandatory Kannada registry extraction.
2. **Crime Scene & Seizure Panchanama Workstation (BNSS §105 & §185)**: Digitizes spot inspections, physical seizures, search raids, and vehicle accident surveys into authentic VTU/KSP 3-paragraph legal Mahazars with 4 Chakbandi boundaries, companion Panch Notices (BNSS §179), and Form 29 Oppige Patra (Consent Letters).
3. **Form 145 Dead Body Inquest Report Workstation (BNSS §194 & KPM Orders 1379/1396)**: Automates the 28-question statutory inquiry for unnatural deaths, suicides, homicides, accidents, and railway fatalities, synthesizing verbal officer observations into an official Form 145 report.
4. **Witness Statement Workstation (BNSS §180 / CrPC §161 & BSA §63)**: Digitizes, denoises, and transcribes witness testimonies across 6 statutory categories, enforcing the statutory Kannada formula (`ಓ.ಹೇ.ಕೇ.ಸ.ಇ.` / *Odi Heliddu Keli Sari Ide*), supporting electronic evidence attachments with SHA-256 integrity hashing, and bilingual PDF generation strictly complying with Section 180(2) BNSS (prohibiting witness signatures).

---

## 🏛️ Four-Pillar Sovereign Investigative Architecture

```mermaid
graph TD
    Officer[KSP Duty Officer / Investigating Officer] -->|KGID Auth & Session| Shell[Kavach Workstation Shell]

    subgraph "Four Sovereign Pillars"
        Shell -->|Pillar 1: Citizen Intake| P1[Complaint & FIR Workstation<br/>BNSS §173]
        Shell -->|Pillar 2: Crime Scene Forensics| P2[Panchanama & Mahazar Workstation<br/>BNSS §105 / §185]
        Shell -->|Pillar 3: Unnatural Death Inquiry| P3[Form 145 Inquest Workstation<br/>BNSS §194]
        Shell -->|Pillar 4: Witness Examination| P4[Witness Statement Workstation<br/>BNSS §180 / CrPC §161]
    end

    subgraph "Speech & Neural Audio Layer"
        P1 & P2 & P3 & P4 -->|Browser Audio Streams| DFN[DeepFilterNet v0.5.6 Neural Noise Suppression]
        DFN -->|Pristine 16kHz WAV| GeminiASR[Google Gemini Speech-to-Text Engine]
    end

    subgraph "AI Legal Intelligence Layer"
        GeminiASR -->|Raw Kannada/English/Hindi Transcripts| GeminiLLM[Google Gemini 2.5 / 3.5 Flash Engine]
        GeminiLLM -->|Extracts 24 FIR Fields| P1Data[Structured FIR Dossier]
        GeminiLLM -->|Synthesizes 3-Paragraph VTU Narrative| P2Data[Structured Panchanama Dossier]
        GeminiLLM -->|Fills 28 Statutory Questions A-J| P3Data[Structured Form 145 Inquest Dossier]
        GeminiLLM -->|Synthesizes Verbatim Kannada Statement & O.H.K.S.I.| P4Data[Structured Witness Statement Dossier]
    end

    subgraph "Relational Persistence Layer (PostgreSQL)"
        P1Data -->|Immutable Storage| DB1[(complaints & sequences)]
        P2Data -->|Draft & Finalized State| DB2[(panchanamas & panchas)]
        P3Data -->|Draft & Finalized State| DB3[(inquests & panchas)]
        P4Data -->|Draft & Finalized State| DB4[(witness_statements)]
    end

    subgraph "Official Vector PDF Microservice (Port 3001)"
        P1Data --> PDF1[complaintRegistrationPdf.js<br/>14-Section Statutory FIR]
        P2Data --> PDF2[panchanamaPdf.js<br/>Official Spot Mahazar]
        P2Data --> PDF3[panchDocumentsPdf.js<br/>BNSS §179 Notice & Form 29 Consent]
        P2Data --> PDF4[supurdnamaPdf.js<br/>Custody Release Bond]
        P3Data --> PDF5[inquestPdf.js<br/>Statutory 28-Question Form 145]
        P4Data --> PDF6[witnessPdf.js<br/>BNSS §180 Statement & O.H.K.S.I.]
    end
```

---

## 🔍 Module Deep-Dive: Pillar 1 — Citizen Complaint & FIR Workstation (BNSS §173)

### 1. Legal Mandate & Objectives
Under **Section 173 of the Bharatiya Nagarik Suraksha Sanhita (BNSS) 2023**, police officers are mandated to reduce every information relating to the commission of a cognizable offence into writing. Kavach AI eliminates verbal-to-written translation errors, protects vulnerable citizens from intimidation, and enforces strict statutory format compliance.

### 2. Operational 6-Step Workflow
1. **Complainant & Officer Identification**: Duty officer captures complainant particulars or station referral details.
2. **Tri-Lingual Speech Statement Capture**:
   - Complainant or officer narrates incident facts verbally in **Kannada, English, or Hindi**.
   - Recorded live via browser Web Audio API or uploaded via audio file (MP3, WAV, M4A, FLAC up to 100MB).
   - **DeepFilterNet v0.5.6** strips background station commotion, sirens, and crowd chatter.
3. **Verbatim Transcript Review**: High-fidelity speech-to-text transcription generated by Gemini with officer editing support.
4. **AI Formal Petition Synthesizer**: Converts conversational facts into a structured, formal legal petition letter complete with legal headers, narrative facts, and formal prayer.
5. **Mandatory Kannada Extraction (24 FIR Fields)**:
   - Regardless of input language, all statutory fields are compulsorily extracted and persisted in **Kannada script ONLY** (`ಕನ್ನಡ ಲಿಪಿ ಮಾತ್ರ`): Complainant Name, Father/Husband's Name, Permanent Address, Place of Occurrence, Distance/Direction from Station, Acts & Sections, Accused & Victim details, and FIR contents narrative.
   - Dynamic classification recommends applicable sections under the **Bharatiya Nyaya Sanhita (BNS) 2023**.
6. **Statutory 14-Section Bilingual FIR Generation**:
   - Assigns gapless, atomic Crime Reference Numbers (`STATION/SEQ/YEAR`).
   - Renders official bilingual FIR PDF via Node.js microservice (`complaintRegistrationPdf.js`).
   - Enforces permanent record immutability (amendment-proof; senior-officer-only deletion guard).

---

## 🔍 Module Deep-Dive: Pillar 2 — Crime Scene & Seizure Panchanama Workstation (BNSS §105)

### 1. Legal Foundation & Standards
- **BNSS Section 105**: Mandates audio-video electronic recording during searches and seizures to ensure evidentiary integrity and forensic admissibility under the **Bharatiya Sakshya Adhiniyam (BSA) 2023**.
- **BNSS Section 185**: Governs search by police officers during investigations.
- **BNSS Section 179**: Statutory notice to witness/panchas requiring their attendance.
- **Karnataka Police Manual (KPM) Chapter 32 & Order 1384 / Form 29**: Governs execution of spot inspections, seizing property, and securing panch consent (Oppige Patra).

### 2. Supported Panchanama Categories
| Category Code | Panchanama Type (English) | Panchanama Type (ಕನ್ನಡ) | Operational Application |
| :--- | :--- | :--- | :--- |
| `spot_panchanama` | Crime Scene / Spot Inspection | ಘಟನಾ ಸ್ಥಳ ಮಹಜರು | Detailed physical examination of the scene of crime, access roads, structures, and surroundings. |
| `seizure_panchanama` | Recovery / Seizure of Property | ಜಪ್ತಿ ಮಹಜರು | Seizure of weapons, stolen articles, illicit substances, or property recovered at the instance of accused. |
| `inquest_spot_panchanama` | Dead Body Scene Inspection | ಶವ ಪಂಚನಾಮೆ ಸ್ಥಳ | Scene inspection where an unnatural demise, homicide, or suicide occurred. |
| `vehicle_accident_panchanama`| Motor Vehicle Accident | ವಾಹನ ಅಪಘಾತ ಸ್ಥಳ | Road accident inspection: skid marks, impact point, vehicle positioning, damage notes, and road dimensions. |
| `search_raid_panchanama` | Search & Raid | ಶೋಧನಾ ಮಹಜರು | Warrants or warrantless searches of premises, godowns, or hideouts under BNSS §185. |
| `digital_panchanama` | Electronic Evidence Seizure | ಡಿಜಿಟಲ್ ಪುರಾವೆ ಮಹಜರು | Seizure of smartphones, laptops, hard drives, and CCTV DVRs with cryptographic hash tracking. |
| `property_release_panchanama`| Property Release / Supurdnama | ಮುದ್ದೆಮಾಲು ಬಿಡುಗಡೆ / ಸುಪುರ್ದನಾಮೆ | Interim release of seized vehicles or valuables to rightful owners against a signed custody bond. |

### 3. Step-by-Step Guided Workstation Workflow
```mermaid
graph LR
    S1[Step 1: Case Dossier<br/>FIR Lookup & Type] --> S2[Step 2: Audio Capture<br/>DeepFilterNet 3 Denoising]
    S2 --> S3[Step 3: Transcript Review<br/>Gemini Verbatim ASR]
    S3 --> S4[Step 4: Draft Editor<br/>VTU 3-Paragraph & 4 Chakbandi]
    S4 --> S5[Step 5: Panch Docs<br/>BNSS §179 Notice & Form 29 Consent]
    S5 --> S6[Step 6: Scene Evidence<br/>Geotagged Photo Upload]
    S6 --> S7[Step 7: Finalize & Print<br/>5-Document PDF Suite]
```

- **Step 1: Case Dossier & Type Selector (`Step1_CaseAndTypeSelector.jsx`)**:
  - Live lookup (`GET /api/v1/panchanama/cases-lookup`) auto-populates registered station FIRs.
  - Links Crime Number, Crime Year, Law Sections, Station Code, and Complainant Particulars.
  - Selects Panchanama Category, inspection date, start time, and completion time.
  - Captures Investigating Officer (IO) particulars in Kannada (`io_name`, `io_designation`).
- **Step 2: Spot Audio Statement Capture (`Step2_AudioCapture.jsx`)**:
  - Live dictation or field audio recording of spot observations.
  - Neural noise suppression strips traffic, rain, and crowd noise.
- **Step 3: Verbatim Transcript Review (`Step3_TranscriptEditor.jsx`)**:
  - Review transcript with word-by-word Kannada transcription.
  - Triggers Gemini 3-paragraph synthesis engine (`POST /api/v1/panchanama/generate-draft`).
- **Step 4: Panchanama Draft Editor (`Step4_PanchanamaDraftEditor.jsx`)**:
  - **Paragraph 1 (Scribe & Summoning)**: Official preamble establishing date, time, station jurisdiction, IO rank, summoning of 2 independent, respectable panchas under BNSS §179, notice issuance, and free consent.
  - **Paragraph 2 (Forensics & 4 Chakbandi Boundaries)**: Precise physical description of the scene, road widths, lighting, soil marks, seized articles (or explicit nil-seizure declaration), and mandatory **4 Compass Boundaries**:
    - **East (ಪೂರ್ವ)**
    - **West (ಪಶ್ಚಿಮ)**
    - **North (ಉತ್ತರ)**
    - **South (ದಕ್ಷಿಣ)**
  - **Paragraph 3 (Read-Over & Conclusion)**: Conclusion time, verbal read-over to panchas in Kannada, mutual affirmation of veracity without coercion, and signing attestation.
  - **Panch Witnesses 1 & 2**: Captures Full Name, Father's Name, Age, Caste, Occupation, Full Residential Address, and Mobile Number for two independent witnesses.
- **Step 5: Panch Notices & Consent Letters (`Step5_EvidenceAndPanchDocs.jsx`)**:
  - **Panch Notice (BNSS §179 / ನೋಟಿಸ್)**: Formal statutory summons issued by the IO to Panch 1 and Panch 2 with crime details. Live split-screen PDF preview and generation.
  - **Panch Consent (Form 29 Oppige Patra / ಒಪ್ಪಿಗೆ ಪತ್ರ)**: Sworn consent letter executed by both panchas certifying independent voluntary participation without inducement.
  - **Supurdnama Custody Bond (ಸುಪುರ್ದನಾಮೆ)**: Conditional indemnity bond for property release.
- **Step 6: Crime Scene Evidence Media Hub (`Step6_CrimeSceneEvidence.jsx`)**:
  - Multi-file evidence uploader supporting scene photographs, sketches, vehicle damage photos, and seized property tags.
  - Categorization, item description, seizure tag indexing, and persistent gallery preview.
- **Step 7: Finalize & Print View (`Step7_FinalizeAndPrintView.jsx`)**:
  - Final sealing (`POST /api/v1/panchanama/finalize`) updates draft to `finalized` status.
  - Instant access to the complete 5-document PDF printing suite.

### 4. Panchanama Registry & 14-Section Case Viewer
The **Panchanama Registry** (`PanchanamaRegistryPage.jsx`) provides an enterprise console for searching and auditing all station panchanamas:
- Real-time search by Panchanama Ref No, Crime Number, IO Name, or Panch Name.
- Status filters (`All`, `Finalized`, `Draft`) and category filters.
- **Full 14-Section Card-Based Modal Inspector**: Read-only verification of case dossier, timing, IO details, Panch 1 particulars, Panch 2 particulars, 3-paragraph narrative, Chakbandi boundaries, seized property list, companion notice/consent records, audio recording playback, and evidence photo gallery.
- Senior-officer-only deletion security (`_is_senior(actor)`).

---

## 🔍 Module Deep-Dive: Pillar 3 — Form 145 Dead Body Inquest Report Workstation (BNSS §194)

### 1. Legal Mandate & Objectives
Under **Section 194 of the Bharatiya Nagarik Suraksha Sanhita (BNSS) 2023** (formerly Section 174 CrPC) and **Karnataka Police Manual Orders 1379(1) and 1396**, police officers must immediately hold an inquiry upon receiving information that a person has committed suicide, been killed by an animal, machinery, or accident, or died under circumstances raising a reasonable suspicion of an offence. The statutory format for recording this investigation is **Form 145 (ಶವದ ಇನ್‌ಕ್ವೆಸ್ಟ್ ಪಂಚನಾಮೆ / Dead Body Inquest Report)**.

### 2. Comprehensive 28-Question Form 145 Statutory Schema
The workstation models and auto-populates all **28 statutory questions** organized into 10 structured sections (A through J):

| Section | Question # | Question Title (English) | ಪ್ರಶ್ನೆ ವಿವರಣೆ (ಕನ್ನಡ) | AI Fillable |
| :---: | :---: | :--- | :--- | :---: |
| **A** | **Q1** | Panch Witnesses Particulars | ಪಂಚಾಯಿತಿಗೆ ಸೇರಿದ ವ್ಯಕ್ತಿಗಳ ಹೆಸರು, ಜಾತಿ, ವೃತ್ತಿ, ಮತ್ತು ವಾಸ ಸ್ಥಳ | ✅ Structured |
| **A** | **Q2** | Deceased Particulars | ಮೃತನ/ಳ ಹೆಸರು, ಲಿಂಗ, ವಯಸ್ಸು, ಜಾತಿ, ತಂದೆಯ ಹೆಸರು ಮತ್ತು ವಾಸಸ್ಥಳ | ✅ Structured |
| **A** | **Q3** | Discovery of Body | ಹೆಣವನ್ನು ಮೊದಲು ಕಂಡವರು ಯಾರು, ಯಾವಾಗ ಮತ್ತು ಎಲ್ಲಿ? | ✅ Text |
| **A** | **Q4** | Last Seen Alive | ಜೀವಂತ ಇದ್ದಾಗ ಅಂತಿಮವಾಗಿ ಕಂಡವರು ಯಾರು, ಎಲ್ಲಿ, ಯಾವಾಗ? | ✅ Text |
| **A** | **Q5** | Physical Description & Marks | ಎತ್ತರ, ಬಣ್ಣ, ಮತ್ತು ಚಹರೆ ಗುರ್ತುಗಳು | ✅ Text |
| **B** | **Q6** | Marital Status & Dowry Inquest | ವಿವಾಹಿತರೆ ಅಥವಾ ಅವಿವಾಹಿತರೆ? ಹೆಂಗಸಾಗಿದ್ದರೆ ಯಾರ ಹೆಂಡತಿ? | ✅ Text |
| **C** | **Q7** | Body Condition & Injuries | ಶವದ ಸ್ಥಿತಿ, ಗಾಯಗಳ ವಿವರ, ಮೈಮೇಲೆ ಸಿಕ್ಕ ವಸ್ತುಗಳ ಪಟ್ಟಿ | ✅ Text |
| **C** | **Q8** | Exact Location & Water Depth | ಹೆಣ ದೊರೆತ ಖಚಿತ ಸ್ಥಳ, ನೀರಿನಲ್ಲಾಗಿದ್ದರೆ ನೀರಿನ ಆಳ | ✅ Text |
| **C** | **Q8a** | Well Ownership | ಆ ಭಾವಿಯು ಸಾರ್ವಜನಿಕ ಭಾವಿಯೇ ಅಥವಾ ಖಾಸಗಿಯೇ? | ✅ Text (Cond.) |
| **C** | **Q8b** | Road Proximity | ಆ ಭಾವಿಯು ಸಾರ್ವಜನಿಕ ರಸ್ತೆಗೆ ಹತ್ತಿರವಾಗಿದೆಯೇ? | ✅ Text (Cond.) |
| **C** | **Q8c** | Parapet Wall / Cover | ಭಾವಿಗೆ ಕೈಪಿಡಿ ಗೋಡೆ ಅಥವಾ ಕವಚ ಇದೆಯೇ? | ✅ Text (Cond.) |
| **D** | **Q9** | Identification by Relatives | ಮೃತ ದೇಹವನ್ನು ಗುರುತಿಸಿದ ಸಂಬಂಧಿಕರು (ರಕ್ತ ಸಂಬಂಧಿಕರ ವಿಚಾರಣೆ) | ✅ Text |
| **D** | **Q10** | Statements of Witnesses | ಸಾಕ್ಷಿ ನೀಡಬಹುದಾದ ಇತರ ಎಲ್ಲ ವ್ಯಕ್ತಿಗಳ ಹೇಳಿಕೆಗಳು | ✅ Text |
| **D** | **Q11** | Apparent Cause of Death | ಸಾವು ಸಂಭವಿಸಲು ಸ್ಪಷ್ಟ / ಪ್ರತ್ಯಕ್ಷ ಕಾರಣಗಳು | ✅ Text |
| **E** | **Q12** | Weapon of Violence | ಹಿಂಸೆಯಿಂದ ಸತ್ತಿದ್ದೆಂದು ಕಂಡುಬಂದರೆ ಬಳಸಿದ ಆಯುಧ ಯಾವುದು? | ✅ Text |
| **E** | **Q13a**| Suspects & Motive | ಯಾರೇ ವ್ಯಕ್ತಿಗಳ ಮೇಲೆ ಸಂದೇಹವಿದ್ದರೆ ವಿವರ ಮತ್ತು ಕಾರಣ | ✅ Text |
| **E** | **Q13b**| Insurance Details | ಮೃತ ವ್ಯಕ್ತಿ ಯಾವುದೇ ವಿಮಾ ಕಂಪನಿಯಲ್ಲಿ ವಿಮೆ ಮಾಡಿಸಿದ್ದರೆ? | ✅ Text |
| **F** | **Q14** | Reason for Post-Mortem | ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆಗೆ ಮೃತ ದೇಹವನ್ನು ಕಳುಹಿಸಿದ ಕಾರಣ | ✅ Text |
| **F** | **Q15** | Post-Mortem Requisition | ವೈದ್ಯಕೀಯ ಪರೀಕ್ಷೆ ಉದ್ದೇಶ, ಆದೇಶಿಸಿದವರು, ಕಾನ್‌ಸ್ಟೇಬಲ್ ವಿವರ | ❌ Officer Input |
| **F** | **Q16** | Burial / Cremation Order | ಯಾರ ಆದೇಶದ ಮೇಲೆ ಮೃತ ದೇಹವನ್ನು ಹೂಳಲಾಯಿತು / ದಹಿಸಲಾಯಿತು? | ❌ Officer Input |
| **G** | **Q17** | Panch Witnesses' Opinion | ಸಾವಿನ ಕಾರಣ ಮತ್ತು ರೀತಿಯ ಬಗ್ಗೆ ಪಂಚಾಯಿತಿದಾರರ ಅಭಿಪ್ರಾಯ | ✅ Text |
| **G** | **Q18** | Panch Witnesses' Signatures | ಮೇಲಿನ ಅಭಿಪ್ರಾಯವನ್ನು ಅನುಮೋದಿಸಿದ ಪಂಚಾಯಿತಿದಾರರ ಸಹಿ | ❌ Signature |
| **G** | **Q19** | Investigating Officer Signature | ತನಿಖಾಧಿಕಾರಿಯ ಸಹಿ ಮತ್ತು ಮುದ್ರೆ | ❌ Signature |
| **H** | **Q20** | Identification Steps (Unknown) | ಮೃತನ ಗುರುತು ಪತ್ತೆಹಚ್ಚಲು ಕೈಗೊಂಡ ಕ್ರಮಗಳು | ✅ Text |
| **H** | **Q21** | Body Temperature at Discovery | ಮೃತ ದೇಹ ಮೊದಲು ಕಂಡಾಗ ಬಿಸಿಯಾಗಿತ್ತೋ ಅಥವಾ ತಣ್ಣಗಾಗಿತ್ತೋ? | ✅ Text |
| **I** | **Q22** | Train Particulars | ಸಂಬಂಧಿಸಿದ ರೈಲಿನ ವಿವರ (ಸಂಖ್ಯೆ, ಹೆಸರು, ಮಾರ್ಗ, ಸಮಯ) | ✅ Text |
| **I** | **Q23** | Railway Locus | ಹೆಣ ದೊರೆತ ನಿಖರ ಸ್ಥಳ (ಹಳಿ, ಪ್ಲಾಟ್‌ಫಾರ್ಮ್, ಲೆವೆಲ್ ಕ್ರಾಸಿಂಗ್) | ✅ Text |
| **I** | **Q24** | Train Direction | ರೈಲು ಹೊರಟ ದಿಕ್ಕು ಮತ್ತು ಬಂದ ದಿಕ್ಕು | ✅ Text |
| **I** | **Q25** | Victim Position on Tracks | ಮೃತ ವ್ಯಕ್ತಿ ಹಳಿಯ ಮೇಲಿದ್ದನೇ / ಕ್ರಾಸಿಂಗ್ ದಾಟುತ್ತಿದ್ದನೇ? | ✅ Text |
| **I** | **Q26** | Railway Signal / Gate Status | ಯಾವುದೇ ಸಿಗ್ನಲ್ ಅಥವಾ ಗೇಟ್ ದೋಷ ವರದಿಯಾಗಿದೆಯೇ? | ✅ Text |
| **J** | **Q27** | Additional Foul Play Clues | ದುಷ್ಕೃತ್ಯ ನಡೆಯಿತೆಂದು ಶಂಕಿಸಲು ಇನ್ನೂ ಏನಾದರೂ ಕಾರಣಗಳಿವೆಯೇ? | ✅ Text |
| **J** | **Q28a**| Investigation Start Time | ತನಿಖೆ ಆರಂಭಿಸಿದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ | ❌ Auto-populated |
| **J** | **Q28b**| Investigation End Time | ತನಿಖೆ ಪೂರ್ತಿಗೊಳಿಸಿದ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ | ❌ Auto-populated |

### 3. Operational 6-Step Inquest Workflow
```mermaid
graph LR
    I1[Step 1: Case Selection<br/>UD Case / FIR Lookup] --> I2[Step 2: Audio Statement<br/>Inquest Audio Capture]
    I2 --> I3[Step 3: Transcript Review<br/>Gemini Verbatim ASR]
    I3 --> I4[Step 4: Form 145 Editor<br/>28 Statutory Questions A-J]
    I4 --> I5[Step 5: Evidence Preview<br/>PM Docs & Scene Photos]
    I5 --> I6[Step 6: Finalize & Seal<br/>Form 145 Vector PDF]
```

- **Step 1: Inquest Case Dossier (`Step1_InquestCaseSelector.jsx`)**:
  - Live lookup (`GET /api/v1/inquest/cases-lookup`) retrieves registered UDR (Unnatural Death Report) or Crime cases.
  - Links Crime Number, Year, Police Station, Sub-Division, District, Sections of Law.
  - Captures Deceased Particulars (Name, Gender, Age, Caste, Father/Husband, Address, Occupation).
  - Captures 2 Independent Panch Witnesses under Section A.
- **Step 2: Inquest Audio Statement Capture (`Step2_InquestAudioCapture.jsx`)**:
  - Records verbal inquiry conducted by IO examining relatives and medical personnel.
  - DeepFilterNet 3 denoising ensures high transcription accuracy in hospital/outdoor conditions.
- **Step 3: Verbatim Transcript Review (`Step3_InquestTranscriptEditor.jsx`)**:
  - Review transcript and triggers Gemini Form 145 synthesis engine (`POST /api/v1/inquest/generate-draft`).
- **Step 4: 28-Question Form 145 Editor (`Step4_InquestForm.jsx`)**:
  - Tabbed statutory editor organized by Sections A through J.
  - Quick-jump navigation between General Details, Marital Status, Injuries & Posture, Apparent Cause, Suspicion, Post-Mortem, Panch Opinion, and Railway Accidental protocols.
  - Live validation ensuring mandatory legal questions are answered.
- **Step 5: Post-Mortem & Evidence Preview (`Step5_InquestEvidencePreview.jsx`)**:
  - Attach post-mortem requisitions, hospital death memos, scene photos, and injury diagrams.
- **Step 6: Finalize & Form 145 PDF Generation (`Step6_InquestFinalize.jsx`)**:
  - Final sealing (`POST /api/v1/inquest/finalize`) marks record as legally complete.
  - Direct download and printing of the official Form 145 vector PDF.

### 4. Inquest Registry (`InquestRegistryPage.jsx`)
- Complete station directory of all recorded Inquest reports.
- Filterable by UDR Number, Deceased Name, Investigating Officer, or Status.
- Read-only 28-question statutory inspector modal with embedded audio playback and evidence viewing.
- Senior-officer-only deletion authorization.

---

## 🔍 Module Deep-Dive: Pillar 4 — Witness Statement Workstation (BNSS §180 / CrPC §161)

### 1. Legal Foundation & Standards
- **BNSS Section 180 (Examination of witnesses by police)**: Corresponds to Section 161 of the former Code of Criminal Procedure (CrPC) 1973. Mandates investigating officers to orally examine any person supposed to be acquainted with the facts and circumstances of the case and reduce statements into writing.
- **BNSS Section 180(2) Mandatory Negative Injunction**: Explicitly provides that **no statement made by any person to a police officer in the course of an investigation shall be signed by the person making it**. Kavach AI strictly prohibits witness signatures on the generated statement, preventing police coercion and ensuring court admissibility.
- **Statutory Kannada Read-Over Formula (`ಓ.ಹೇ.ಕೇ.ಸ.ಇ.`)**: In accordance with Karnataka Police Manual practices, the conclusion of the statement must bear the statutory formula abbreviation **"ಓ.ಹೇ.ಕೇ.ಸ.ಇ."** (*ಓದಿ ಹೇಳಿದ್ದು ಕೇಳಿ ಸರಿ ಇದೆ* — Read over to the witness, explained, heard, and acknowledged as true and correct).
- **Investigating Officer Attestation Block**: Recorded at the lower-left margin under `ನನ್ನ ಮುಂದೆ:` (*Before Me:*) documenting the Investigating Officer's Name, Rank/Designation, KGID Number, and Police Station.
- **BSA Section 63 Electronic Evidence Safeguards**: Audio-video electronic recording of the examination and automatic SHA-256 cryptographic hashing of all supporting digital records.

### 2. Supported Statutory Witness Categories
| Category Code | Witness Type (English) | ಸಾಕ್ಷಿದಾರರ ಪ್ರಕಾರ (ಕನ್ನಡ) | Evidentiary Role & Scenario |
| :--- | :--- | :--- | :--- |
| `eye_witness` | Eye Witness | ಕಣ್ಣಾರೆ ಕಂಡ ಸಾಕ್ಷಿ | Direct eyewitness who observed the incident, physical altercation, or crime commission firsthand. |
| `injured_victim` | Injured Victim | ಗಾಯಾಳು / ಸಂತ್ರಸ್ತ ಸಾಕ್ಷಿ | Complainant or injured victim providing first-person testimony regarding harm or assault. |
| `circumstantial` | Circumstantial Witness | ಸನ್ನಿವೇಶ ಸಾಕ್ಷಿ | Witness establishing motives, timeline, last-seen proximity, or suspicious behavioral patterns. |
| `police_personnel` | Police Personnel | ಪೊಲೀಸ್ ಸಿಬ್ಬಂದಿ ಸಾಕ್ಷಿ | Head Constables, patrol officers, or beat staff who responded to scene or apprehended accused. |
| `panch_official` | Panch / Official Witness | ಪಂಚ / ಅಧಿಕೃತ ಸಾಕ್ಷಿ | Independent citizen who witnessed recovery under BNSS §185 or spot mahazar under BNSS §105. |
| `expert_medical` | Expert / Medical Witness | ತಜ್ಞ / ವೈದ್ಯಕೀಯ ಸಾಕ್ಷಿ | Treating physician, MLC medical officer, motor vehicle inspector (IMV), or forensic expert. |

### 3. Operational 6-Step Guided Workstation Workflow
```mermaid
graph LR
    W1[Step 1: Case Dossier<br/>FIR Lookup & Witness Demographics] --> W2[Step 2: Audio Capture<br/>DeepFilterNet 3 Denoising]
    W2 --> W3[Step 3: Transcript Review<br/>Gemini Verbatim ASR]
    W3 --> W4[Step 4: Live Editor<br/>Split-Screen A4 Preview & O.H.K.S.I.]
    W4 --> W5[Step 5: Evidence Upload<br/>1x4 Grid & SHA-256 Hashing]
    W5 --> W6[Step 6: Finalize & Print<br/>Centered Ref & 1x4 Action Suite]
```

- **Step 1: Case Dossier & Witness Demographics (`Step1_WitnessCaseSelector.jsx`)**:
  - Live lookup (`GET /api/v1/witness/cases-lookup`) auto-retrieves registered station FIRs with Crime Number, Year, Station, and Law Sections.
  - Comprehensive witness demographic profiling: Full Name (`witness_name`), Guardian Name (`witness_father_name`), Age (`witness_age`), Gender (`witness_gender`), Caste (`witness_caste`), Occupation (`witness_occupation`), Full Residential Address (`witness_address`), and Phone Number (`witness_phone`).
  - Categorization into 1 of the 6 statutory witness categories.
  - Investigating Officer details auto-populated from officer session (`io_name`, `io_designation`, `io_kgid`).
- **Step 2: Witness Audio Capture & Denoising (`Step2_WitnessAudioCapture.jsx`)**:
  - Live browser recording with real-time waveform visualizer or direct audio upload (MP3, WAV, M4A, FLAC).
  - DeepFilterNet v0.5.6 neural noise suppression removes station sirens, crowd murmurs, and fan noise, producing a clean 16kHz audio stream.
- **Step 3: Verbatim Transcript Review (`Step3_WitnessTranscriptEditor.jsx`)**:
  - Gemini Speech-to-Text generates high-accuracy Kannada verbatim transcription.
  - Word-by-word officer transcript editor with Kannada virtual keyboard support.
  - Triggers AI witness statement synthesis engine (`POST /api/v1/witness/generate-draft`).
- **Step 4: Live Split-Screen A4 Statement Editor (`Step4_WitnessStatementEditor.jsx`)**:
  - **Left Panel (Editable Drafting Console)**: Officer can refine the formal opening preamble, incident narrative, specific questions put to witness, and answers received.
  - **Right Panel (Live A4 Paper Preview)**: Real-time rendered legal A4 sheet showing:
    - Official Station Header with FIR Number and Law Sections.
    - Witness demographic block in formal legal Kannada phrasing (`ನಾನು ಮೇಲ್ಕಂಡ ವಿಳಾಸದಲ್ಲಿ ವಾಸವಾಗಿದ್ದು...`).
    - Verbatim statement body text.
    - Statutory disclaimer box citing **Section 180(2) BNSS** (witness signature strictly prohibited).
    - Bottom-left `ನನ್ನ ಮುಂದೆ:` Investigating Officer attestation block.
    - Bottom-right **`ಓ.ಹೇ.ಕೇ.ಸ.ಇ.`** statutory formula.
- **Step 5: Supporting Evidence & Document Upload (`Step5_WitnessEvidenceUpload.jsx`)**:
  - Streamlined **1×4 horizontal card layout** across 4 evidence buckets:
    1. **Photo / Visual** (Scene photos, injury photos, vehicle images)
    2. **Document / Record** (Medical records, MLC memos, bills, notices)
    3. **Audio / Video** (CCTV recordings, mobile clips, call logs)
    4. **Forensic / ID** (Aadhaar/Voter ID, blood reports, FSL memos)
  - Automatic SHA-256 cryptographic checksum calculation on upload for tamper-proof BSA Section 63 chain-of-custody compliance.
- **Step 6: Finalize, Lock & Print Suite (`Step6_WitnessFinalizePrint.jsx`)**:
  - Legally seals draft into `finalized` status (`POST /api/v1/witness/finalize`) with atomic reference number generation (`WS/{station_code}/{year}/{seq}`).
  - **Centered Reference Card**: High-contrast, clean center-aligned display of the unique Statement Reference Number without clutter.
  - **Aligned 1×4 Action Grid**: 4 balanced, edge-to-edge buttons:
    1. **Print Statement PDF** (triggers vector PDF download)
    2. **New Witness** (resets form to Step 1 for next witness in same or new case)
    3. **Witness Registry** (navigates to Station Witness Archive)
    4. **Station Dashboard** (returns to primary command console)

### 4. Station Witness Registry & In-Page Evidence Viewer (`WitnessRegistryPage.jsx`)
- Centralized station repository of all witness examinations recorded under BNSS §180 / CrPC §161.
- **Search & Filters**: Instant multi-attribute search by Statement Ref No, Crime No, Witness Name, IO Name, or Category, with status tabs (`All`, `Finalized`, `Draft`).
- **Comprehensive Read-Only Modal Inspector**:
  - Case Dossier & Law Sections.
  - Witness Demographics & Category badge.
  - Complete verbatim Kannada statement text.
  - Embedded audio recording player for playback of recorded examination.
  - Supporting Documents table with dedicated **Actions** column.
- **Interactive Evidence Preview Modal**:
  - Instant in-page inspection of attached files without navigating away:
    - **PDF Documents**: Embedded interactive PDF viewer.
    - **Images**: High-resolution image preview.
    - **Audio/Video**: Native HTML5 media players.
  - 1-click clipboard copy of SHA-256 cryptographic hash with immediate visual confirmation.
- **Role-Based Access Control**: Strict senior-officer-only deletion guard (`_is_senior(actor)`).

---

## 🖨️ Vector PDF Generation Engine Architecture

Kavach AI features an independent, high-performance Node.js PDF microservice running on **port 3001** (`backend/pdf-service`). It is built using `pdf-lib`, `fontkit`, and custom Kannada/Hindi complex text layout shaping engines.

### Official PDF Document Suite
| Document Type | Microservice Generator | Statutory Reference | Core Capabilities |
| :--- | :--- | :--- | :--- |
| **Official FIR Copy** | `complaintRegistrationPdf.js` | BNSS §173 | 14 statutory sections, Crime Number (`STATION/SEQ/YEAR`), acts & sections, dynamic accused/victim tables, pure black 0.5px grid, dynamic read-over timestamp. |
| **Formal Complaint Letter** | `complaintLetterPdf.js` | KSP Station Petition | Official petition formatting with station header, complainant particulars, detailed facts, and formal prayer. |
| **Panchanama Mahazar** | `panchanamaPdf.js` | BNSS §105 / §185, KPM Ch. 32 | Authentic VTU 3-paragraph narrative, 4 Chakbandi boundaries (East, West, North, South), Panch 1 & 2 details, seizure schedule, IO signature block. |
| **Panch Witness Notice** | `panchDocumentsPdf.js` | BNSS §179 | Statutory summons issued to Panch 1 and Panch 2 with official crime reference. |
| **Panch Consent Letter** | `panchDocumentsPdf.js` | KPM Form 29 (Oppige Patra) | Sworn voluntary consent letter executed by panchas certifying non-coerced participation. |
| **Supurdnama Custody Bond** | `supurdnamaPdf.js` | BNSS §497 / §503 | Conditional interim release indemnity bond for vehicles and seized properties. |
| **Form 145 Inquest Report** | `inquestPdf.js` | BNSS §194, KPM Orders 1379/1396 | Statutory 28-question layout in Kannada, orphan-protected section headers, statutory in-place signature blocks. |
| **Witness Statement** | `witnessPdf.js` | BNSS §180 / CrPC §161, BSA §63 | Official KSP header, dynamic multi-line wrapping for law sections (`ಕಲಂಗಳು: `), full-width residential address (`ವಿಳಾಸ: `), demographics layout (`ಜಾತಿ: `, `ವೃತ್ತಿ: `), verbatim statement body, statutory disclaimer under Sec 180(2) BNSS strictly prohibiting witness signature, bottom-right `ಓ.ಹೇ.ಕೇ.ಸ.ಇ.` formula, bottom-left `ನನ್ನ ಮುಂದೆ:` IO attestation block. |

### Technical PDF Rendering Features:
- **Zero Tofu Glyph Rendering**: Native integration of official **Nudi Unicode** (`NudiUni01e.ttf`) and **Noto Sans Kannada** fonts.
- **Dynamic Y-Coordinate Calculation**: Line-by-line page-break arithmetic preventing overlapping text and uneven gaps across multi-page documents.
- **Pure Black Typography**: High-contrast legal styling (`rgb(0,0,0)`) matching official government court submission guidelines.

---

## 🗄️ Database Architecture & Relational Schema (PostgreSQL)

The persistence layer is managed via **SQLAlchemy 2.0 Async Engine** with PostgreSQL 15+, comprising **11 core relational tables**:

```mermaid
erDiagram
    POLICESTATIONS ||--o{ USERS : "employs"
    POLICESTATIONS ||--o{ COMPLAINTS : "registers"
    POLICESTATIONS ||--o{ PANCHANAMAS : "executes"
    POLICESTATIONS ||--o{ INQUESTS : "conducts"
    POLICESTATIONS ||--o{ WITNESS_STATEMENTS : "records"
    USERS ||--o{ COMPLAINTS : "receives"
    USERS ||--o{ PANCHANAMAS : "investigates"
    USERS ||--o{ INQUESTS : "investigates"
    USERS ||--o{ WITNESS_STATEMENTS : "examines"
    PANCHANAMAS ||--o{ PANCHANAMA_PANCHAS : "includes 2 panchas"
    INQUESTS ||--o{ INQUEST_PANCHAS : "includes 2 panchas"
    POLICESTATIONS ||--o{ STATION_COMPLAINT_SEQUENCES : "tracks counter"
```

| Table Name | Primary Key | Role & Key Columns |
| :--- | :--- | :--- |
| **`policestations`** | `station_id` (UUID) | Station directory: `district`, `circle`, `station_code`, `station_name`, `sho_name`, `contact_number`. |
| **`users`** | `user_id` (UUID) | Police personnel: `kgid_number` (unique), `password_hash`, `full_name`, `designation`, `role`, `station_id`. |
| **`complaints`** | `complaint_id` (UUID) | Master FIR records (59 fields): `complaint_reference_number`, mandatory Kannada metadata, accused/victim JSON arrays, audio path. Strictly immutable post-registration. |
| **`station_complaint_sequences`** | `(station_code, sequence_year)` | Atomic sequential counter ensuring gapless Crime Numbers (`STATION/SEQ/YEAR`). |
| **`panchanamas`** | `id` (UUID) | Master Panchanama records: `crime_number`, `crime_year`, `panchanama_type`, `inspection_date`, `start_time`, `end_time`, `io_name`, `io_designation`, `body_paragraph_1`, `body_paragraph_2`, `concluding_paragraph`, `type_specific_data`, `supporting_documents`, `companion_docs`, `status`. |
| **`panchanama_panchas`** | `id` (UUID) | Independent Panch witnesses (BNSS §179): `panchanama_id`, `panch_order` (1 or 2), `full_name`, `father_name`, `age`, `caste`, `occupation`, `address`, `mobile_number`. |
| **`inquests`** | `id` (UUID) | Master Form 145 Inquest records: `crime_number`, `crime_year`, `udr_number`, `deceased_name`, `deceased_gender`, `deceased_age`, `deceased_caste`, `deceased_address`, `form_145_data` (all 28 Q&A JSONB), `supporting_documents`, `status`. |
| **`inquest_panchas`** | `id` (UUID) | Inquest Panch witnesses (Form 145 Q1): `inquest_id`, `panch_order` (1 or 2), `full_name`, `father_name`, `age`, `caste`, `occupation`, `address`, `mobile_number`. |
| **`witness_statements`** | `id` (UUID) | Master BNSS §180 Witness Statement records (35 columns): `statement_reference_number` (`WS/SEQ/YEAR`), `crime_number`, `crime_year`, `police_station`, `acts_sections`, `witness_name`, `witness_father_name`, `witness_age`, `witness_gender`, `witness_caste`, `witness_occupation`, `witness_address`, `witness_phone`, `witness_type`, `io_name`, `io_designation`, `io_kgid`, `examination_date`, `statement_text`, `audio_file_path`, `supporting_documents` (JSONB with SHA-256 hashes), `status`. 5 dedicated B-tree indexes. |
| **`role_permissions`** | `permission_id` (UUID) | RBAC security matrix for `developer`, `system_admin`, and `officer`. |
| **`dashboard_statistics`** | `stat_id` (UUID) | Station KPI aggregate cache for high-speed dashboard analytics. |

---

## 🌐 Complete REST API Route Reference

### 1. Authentication & System Administration (`/api/v1/auth/`)
- `POST /api/v1/auth/login` — Sovereign officer login via KGID Number & Password (issues JWT).
- `GET /api/v1/auth/me` — Decodes token and returns current officer session and permissions.
- `GET /api/v1/auth/station/officers` — Fetches active station personnel directory.
- `POST /api/v1/auth/officer/create` — Provisions a new station officer profile (Admin only).

### 2. Complaint & FIR Workstation API (`/api/v1/complaint/`)
- `POST /api/v1/complaint/preprocess_audio` — Neural background noise suppression via DeepFilterNet.
- `POST /api/v1/complaint/transcribe` — Tri-lingual ASR speech-to-text transcription.
- `POST /api/v1/complaint/write_letter` — Synthesizes formal legal petition letter.
- `POST /api/v1/complaint/register` — Registers finalized immutable FIR with Crime Reference Number.
- `POST /api/v1/complaint/save-draft` — Auto-saves pending complaint intake draft.
- `GET /api/v1/complaint/cases` — Filterable station complaint directory.
- `GET /api/v1/complaint/{id}` — Fetches 14-section read-only FIR inspection record.
- `DELETE /api/v1/complaint/{id}` — Senior-officer-only deletion route (`_is_senior` guard).

### 3. Panchanama & Mahazar Workstation API (`/api/v1/panchanama/`)
- `GET /api/v1/panchanama/cases-lookup` — Auto-fetches registered FIRs in officer's station for Step 1 linking.
- `POST /api/v1/panchanama/preprocess_audio` — Neural denoising on crime scene voice dictations.
- `POST /api/v1/panchanama/transcribe` — Transcribes scene audio to Kannada verbatim text.
- `POST /api/v1/panchanama/generate-draft` — Gemini synthesizes authentic VTU 3-paragraph legal narrative and Chakbandi boundaries.
- `POST /api/v1/panchanama/generate-companion-docs` — Synthesizes BNSS §179 Panch Notice and Form 29 Oppige Patra.
- `POST /api/v1/panchanama/upload-evidence` — Uploads and catalogs geotagged crime scene media and seizure articles.
- `POST /api/v1/panchanama/save-draft` — Persists draft state and panch records across all 7 steps.
- `POST /api/v1/panchanama/finalize` — Legally seals draft into `finalized` status.
- `GET /api/v1/panchanama/registry` — Master station panchanama registry with search and category filters.
- `GET /api/v1/panchanama/{id}` — Full 14-section inspection dossier including media and panchas.
- `GET /api/v1/panchanama/pdf/{id}` — Downloads official Panchanama Mahazar PDF.
- `GET /api/v1/panchanama/pdf/notice/{id}/{panch_order}` — Downloads Panch 1 or Panch 2 Notice PDF.
- `POST /api/v1/panchanama/pdf/preview-notice` — Real-time split-screen live preview of Panch Notice.
- `GET /api/v1/panchanama/pdf/consent/{id}/{panch_order}` — Downloads Panch 1 or Panch 2 Consent PDF.
- `POST /api/v1/panchanama/pdf/preview-consent` — Real-time split-screen live preview of Panch Consent.
- `DELETE /api/v1/panchanama/{id}` — Senior-officer-only deletion route.

### 4. Form 145 Inquest Report Workstation API (`/api/v1/inquest/`)
- `GET /api/v1/inquest/cases-lookup` — Auto-fetches registered UDR/Crime cases for Inquest Step 1 linking.
- `POST /api/v1/inquest/preprocess_audio` — DeepFilterNet noise removal for inquest statements.
- `POST /api/v1/inquest/transcribe` — Speech recognition for inquest witness inquiry.
- `POST /api/v1/inquest/generate-draft` — Gemini synthesizes all 28 statutory questions of Form 145.
- `POST /api/v1/inquest/upload-evidence` — Uploads post-mortem documents, scene media, and PM requisitions.
- `POST /api/v1/inquest/save-draft` — Persists Form 145 draft answers and panch witness details.
- `POST /api/v1/inquest/finalize` — Legally seals inquest record into `finalized` status.
- `GET /api/v1/inquest/registry` — Station Inquest registry directory.
- `GET /api/v1/inquest/{id}` — Retrieves full 28-question inspection record.
- `GET /api/v1/inquest/{id}/pdf` — Downloads official Form 145 Dead Body Inquest Report PDF.
- `DELETE /api/v1/inquest/{id}` — Senior-officer-only deletion route.

### 5. Witness Statement Workstation API (`/api/v1/witness/`)
- `GET /api/v1/witness/cases-lookup` — Auto-fetches registered FIRs in officer's station for Step 1 linking.
- `POST /api/v1/witness/preprocess_audio` — Neural background noise suppression via DeepFilterNet v0.5.6.
- `POST /api/v1/witness/transcribe` — High-accuracy verbatim Kannada speech-to-text transcription.
- `POST /api/v1/witness/generate-draft` — Google Gemini synthesizes structured statutory Kannada statement.
- `POST /api/v1/witness/upload-evidence` — Uploads and catalogs supporting evidence items with cryptographic SHA-256 checksums.
- `POST /api/v1/witness/save-draft` — Persists witness statement draft data across all 6 steps.
- `POST /api/v1/witness/finalize` — Legally seals draft into `finalized` status and generates atomic reference number (`WS/{station_code}/{year}/{seq}`).
- `GET /api/v1/witness/registry` — Master station witness registry with real-time search, status tabs, and category filters.
- `GET /api/v1/witness/{id}` — Full read-only inspection dossier including media and attachments.
- `GET /api/v1/witness/{id}/pdf` — Downloads official BNSS §180 Witness Statement vector PDF.
- `POST /api/v1/witness/preview-pdf` — Generates real-time split-screen live PDF preview.
- `DELETE /api/v1/witness/{id}` — Senior-officer-only deletion route (`_is_senior` guard).
- `DELETE /api/v1/witness/evidence/{statement_id}/{doc_id}` — Deletes single uploaded evidence document.

---

## 💻 Complete Technology Stack

| Layer | Technology | Version / Specification | Role in System |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | **React 18** | Vite 8.1 SPA, React Router v6, Lucide Icons | Reactive workstation UI with auto-recovering code-splitting chunks |
| **Frontend Styling** | **Vanilla CSS3** | Custom HSL-tailored Navy/Saffron design tokens | High-contrast, zero-framework, distraction-free police workstation styling |
| **Backend Engine** | **FastAPI** | Python 3.11, Uvicorn ASGI Server | High-throughput asynchronous REST gateway on port 8080 |
| **Database ORM** | **SQLAlchemy 2.0** | AsyncPG driver, PostgreSQL 15+ | 11-table relational schema with atomic sequences and JSONB storage |
| **Audio Processing** | **DeepFilterNet** | Version 0.5.6, PyDub, FFmpeg | Neural network noise suppression running pre-warmed weights |
| **AI / ASR Engines** | **Google Gemini** | 2.5 Flash / 3.5 Flash via REST API | Multilingual speech-to-text, 3-paragraph Mahazar synthesis, Form 145 & Witness generation |
| **PDF Microservice** | **Node.js + Express** | Port 3001, `pdf-lib`, `fontkit` | Vector PDF rendering with embedded Nudi Unicode fonts (FIR, Panchanama, Inquest, Witness) |
| **Cloud Infrastructure**| **Google Cloud Platform**| Cloud Run, Cloud SQL, Cloud Storage | Auto-scaling serverless deployment in `asia-south1` (Mumbai) |

---

## 📂 Exhaustive Project Directory Structure

```text
KavachAI/
├── .gitignore                         # Root Git exclusion rules
├── README.md                          # Official Master Project Documentation
├── backend/
│   ├── Dockerfile                     # Multi-stage Cloud Run container specification
│   ├── run.py                         # Local backend execution script (Port 8080)
│   ├── main.py                        # FastAPI Application & Router Entrypoint
│   ├── requirements.txt               # Python production dependencies
│   ├── app/
│   │   ├── api/v1/                    # API Endpoints
│   │   │   ├── auth_cases.py          # KGID Auth, Station Provisioning & Lookup
│   │   │   ├── complaint.py           # Complaint Registration & FIR Engine (Pillar 1)
│   │   │   ├── panchanama.py          # Panchanama Workstation Endpoints (Pillar 2)
│   │   │   ├── inquest.py             # Form 145 Inquest Workstation Endpoints (Pillar 3)
│   │   │   ├── witness.py             # Witness Statement Workstation Endpoints (Pillar 4)
│   │   │   └── meta.py                # District & Police Rank metadata
│   │   ├── core/                      # Core configuration & utilities
│   │   │   ├── config.py              # Environment settings & secrets loader
│   │   │   ├── database.py            # SQLAlchemy Async Session factory
│   │   │   ├── security.py            # Bcrypt hashing & JWT token handling
│   │   │   ├── timezone.py            # IST naive timestamp utilities
│   │   │   └── storage.py             # Media & document path resolver
│   │   └── models/                    # PostgreSQL Relational Models (11 Tables)
│   │       ├── models.py              # Core Users, Stations, Complaints & Sequences
│   │       ├── panchanama_models.py   # Panchanamas & PanchanamaPanchas models
│   │       ├── inquest_models.py      # Inquests & InquestPanchas models
│   │       └── witness_models.py      # WitnessStatements master model (35 columns)
│   ├── audio/
│   │   └── processor.py               # DeepFilterNet v0.5.6 noise reduction pipeline
│   ├── config/
│   │   ├── prompts.py                 # Gemini complaint synthesis prompts
│   │   ├── panchanama_prompts.py      # VTU 3-paragraph & Chakbandi prompts
│   │   ├── inquest_prompts.py         # Form 145 28-question statutory schemas & prompts
│   │   └── witness_prompts.py         # Witness statement structuring & O.H.K.S.I. prompts
│   ├── fonts/                         # Embedded PDF Typography
│   │   ├── NudiUni01e.ttf             # Official Karnataka Nudi Unicode Font
│   │   └── NotoSansKannada-Regular.ttf
│   ├── pdf-service/                   # Vector PDF Microservice (Port 3001)
│   │   ├── index.js                   # Express Server Entrypoint
│   │   ├── package.json               # PDF Service dependencies (pdf-lib, fontkit)
│   │   └── generators/
│   │       ├── complaintRegistrationPdf.js # 14-Section Bilingual FIR Copy
│   │       ├── complaintLetterPdf.js       # Formal Complaint Letter
│   │       ├── panchanamaPdf.js            # Official Panchanama Mahazar
│   │       ├── panchDocumentsPdf.js        # BNSS §179 Notice & Form 29 Consent
│   │       ├── supurdnamaPdf.js            # Supurdnama Custody Release Bond
│   │       ├── inquestPdf.js               # Statutory 28-Question Form 145 Report
│   │       ├── witnessPdf.js               # BNSS §180 Witness Statement & O.H.K.S.I.
│   │       └── pdfHelpers.js              # Vector layout & Kannada shaping engine
│   └── services/                      # AI Service Integrations
│       ├── gemini_service.py          # Google Gemini API connector
│       ├── panchanama_service.py      # Panchanama extraction & transliteration
│       ├── inquest_service.py         # Form 145 extraction & parsing service
│       ├── witness_service.py         # Witness statement synthesis & AI normalization
│       └── translation_service.py     # Kannada metadata extraction service
└── kavach-frontend/                   # React 18 SPA Source Code
    ├── package.json                   # Node package dependencies
    ├── vite.config.js                 # Vite build & proxy configuration
    ├── src/
    │   ├── App.jsx                    # React Router & protected route definitions
    │   ├── main.jsx                   # Application entrypoint
    │   ├── index.css                  # Sovereign Navy & Saffron theme tokens
    │   ├── components/
    │   │   ├── common/                # Selects, Badges, Modals, InactivityTimer
    │   │   ├── layout/                # TopNavbar, Collapsible Sidebar, Footer
    │   │   └── complaint/             # AudioCapture, DraftEditor, 14-Section Forms
    │   ├── context/
    │   │   ├── AuthContext.jsx        # KGID Session state & permissions provider
    │   │   └── LanguageContext.jsx    # Bilingual UI localization state (KN/EN)
    │   └── pages/
    │       ├── LandingPage.jsx        # Public workstation welcome landing
    │       ├── LoginPage.jsx          # Sovereign KGID authentication portal
    │       ├── ComplaintRegistryPage.jsx # Case Archive & 14-section read-only viewer
    │       ├── panchanama/            # Pillar 2: Panchanama Workstation
    │       │   ├── PanchanamaModule.jsx             # 7-Step Guided Workflow Engine
    │       │   ├── PanchanamaRegistryPage.jsx       # Panchanama Master Archive
    │       │   ├── Step1_CaseAndTypeSelector.jsx    # FIR Lookup & Category Picker
    │       │   ├── Step2_AudioCapture.jsx           # Scene Audio & Denoising
    │       │   ├── Step3_TranscriptEditor.jsx       # Transcript Review & AI Prompting
    │       │   ├── Step4_PanchanamaDraftEditor.jsx  # VTU 3-Paragraph & 4 Chakbandi
    │       │   ├── Step5_EvidenceAndPanchDocs.jsx   # Panch Notices & Consent Letters
    │       │   ├── Step6_CrimeSceneEvidence.jsx     # Geotagged Media Uploader
    │       │   └── Step7_FinalizeAndPrintView.jsx   # Sealing & PDF Generation Suite
    │       ├── inquest/               # Pillar 3: Form 145 Inquest Workstation
    │       │   ├── InquestModule.jsx                # 6-Step Guided Workflow Engine
    │       │   ├── InquestRegistryPage.jsx          # Inquest Master Archive
    │       │   ├── Step1_InquestCaseSelector.jsx    # UDR / Crime Lookup & Deceased
    │       │   ├── Step2_InquestAudioCapture.jsx    # Inquest Audio Statement Capture
    │       │   ├── Step3_InquestTranscriptEditor.jsx# Transcript Review
    │       │   ├── Step4_InquestForm.jsx            # 28 Statutory Questions (A-J)
    │       │   ├── Step5_InquestEvidencePreview.jsx # PM Docs & Scene Photo Gallery
    │       │   └── Step6_InquestFinalize.jsx        # Sealing & Form 145 PDF Suite
    │       ├── witness/               # Pillar 4: Witness Statement Workstation
    │       │   ├── WitnessModule.jsx                # 6-Step Guided Workflow Engine
    │       │   ├── WitnessRegistryPage.jsx          # Station Witness Registry & In-Page Media Inspector
    │       │   ├── Step1_WitnessCaseSelector.jsx    # FIR Lookup & Witness Demographics
    │       │   ├── Step2_WitnessAudioCapture.jsx    # Witness Audio Capture & Denoising
    │       │   ├── Step3_WitnessTranscriptEditor.jsx# Verbatim Transcript Review
    │       │   ├── Step4_WitnessStatementEditor.jsx # Split-Screen A4 Preview & O.H.K.S.I.
    │       │   ├── Step5_WitnessEvidenceUpload.jsx  # 1x4 Evidence Grid & SHA-256 Hashing
    │       │   └── Step6_WitnessFinalizePrint.jsx   # Centered Ref & 1x4 Action Buttons
    │       └── dashboard/
    │           ├── StationDashboard.jsx             # Station Inspector Analytics
    │           └── DeveloperPanel.jsx               # System Diagnostics & Provisioning
```

---

## 🛠️ Local Development & Quickstart Guide

### System Prerequisites
- **Python**: `3.11` or higher
- **Node.js**: `18.x` or higher
- **PostgreSQL**: `15.x` or higher
- **FFmpeg**: Installed and accessible in system `PATH` (required for DeepFilterNet & audio processing)

### 1. Repository Setup
```bash
git clone https://github.com/your-org/KavachAI.git
cd KavachAI
```

### 2. Backend Environment Setup
```bash
cd backend
python -m venv venv

# Windows (PowerShell):
venv\Scripts\Activate.ps1
# Linux / macOS:
source venv/bin/activate

pip install -r requirements.txt
```

### 3. PDF Microservice Setup
```bash
cd backend/pdf-service
npm install
```

### 4. Frontend Setup
```bash
cd ../../kavach-frontend
npm install
```

### 5. Running the 3-Tier System Locally
Open three terminal tabs:

- **Terminal 1: FastAPI Backend (Port 8080)**:
  ```bash
  cd backend
  python run.py
  ```
  *Swagger OpenAPI documentation available at `http://localhost:8080/docs`.*

- **Terminal 2: Node.js PDF Microservice (Port 3001)**:
  ```bash
  cd backend/pdf-service
  node index.js
  ```
  *Microservice listening at `http://localhost:3001`.*

- **Terminal 3: React Frontend (Port 5173)**:
  ```bash
  cd kavach-frontend
  npm run dev
  ```
  *Workstation interface accessible at `http://localhost:5173`.*

---

## 🔑 Environment Variables Configuration (`.env.example`)

### Backend Configuration (`backend/.env`)
```env
# Application Settings
APP_NAME=KavachAI
ENVIRONMENT=development
DEBUG=True
PORT=8080

# Database Connection (PostgreSQL 15+)
DATABASE_URL=postgresql+asyncpg://kavach_user:kavach_pass@localhost:5432/kavach_db

# Security & Session
SECRET_KEY=generate-a-strong-jwt-secret-key-32-chars-min
ACCESS_TOKEN_EXPIRE_MINUTES=480

# AI Services
GEMINI_API_KEY=your-google-gemini-api-key-here
GCP_PROJECT_ID=your-gcp-project-id
GCP_LOCATION=asia-south1

# File Storage & FFmpeg
STORAGE_DIR=storage/media
UPLOAD_DIR=storage/uploads
FFMPEG_PATH=ffmpeg

# PDF Microservice Endpoint (Port 3001)
PDF_SERVICE_URL=http://localhost:3001/generate-pdf
PDF_SERVICE_PORT=3001

# Officer Onboarding SMTP (Gmail)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=ksp.kavach.alerts@ksp.gov.in
SMTP_PASSWORD=your-gmail-app-password
```

### Frontend Configuration (`kavach-frontend/.env`)
```env
VITE_API_BASE_URL=http://localhost:8080
```

---

## 🔒 Security, Integrity & Immutability Protocols

1. **Sovereign KGID Authentication & Direct Bcrypt (REM-22)**: All police accounts are bound to permanent Karnataka Government Insurance Department (KGID) Numbers (`KGID-XXXXXXX`) using cryptographically signed HMAC-SHA256 JWT tokens. Password verification uses direct, hardened `bcrypt` (work factor 12) with zero legacy `passlib` or third-party OTP/Firebase dependencies.
2. **Atomic Concurrency-Safe Case Reference Generator (BUG-09)**: PostgreSQL `pg_insert` upsert strategy with exclusive row-level locking (`with_for_update`) guarantees strictly gapless, collision-free reference numbers (`{STATION_CODE}/{SEQ}/{YEAR}`) under heavy concurrent officer registrations without deadlocks.
3. **Hardened Session Cookie Policy (BUG-10)**: Session cookies are strictly configured with `HttpOnly=True`, `SameSite=lax`, and environment-aware `Secure=True` in production, preventing script-based token harvesting and cross-site request leakage.
4. **Stateful Token Revocation & Distributed Logout (BUG-11)**: PostgreSQL-backed `revoked_tokens` persistent storage paired with high-performance O(1) in-memory caching. Immediate cryptographic invalidation upon logout prevents token replay across server instances and container restarts.
5. **Complete Station Isolation & Unassigned Officer Guard (BUG-12 / REM-12)**: Comprehensive station isolation across all four pillars (Complaint, Panchanama, Inquest, Witness Statement, Audio Streams, and PDF Exports). Station contexts are authoritatively resolved from database records; officers without assigned police stations and records with unassigned station IDs fail closed (`HTTP 403`), with unscoped global access strictly restricted to developer diagnostic roles.
6. **Asynchronous & Throttled Audio Architecture (BUG-13 / REM-23)**: Heavy voice denoising and conversion operates behind an asynchronous background queue (`AudioTaskManager`) with HTTP 202 Accepted semantics and worker throttling (max 3 concurrent jobs), while preserving backward-compatible synchronous paths.
7. **Strict Application-Level Record Immutability**: Registered complaints and finalized panchanamas, inquests, and witness statements are strictly immutable at the application layer. Direct update routes, modification timestamps, and edit forms reject changes (`HTTP 400`/`HTTP 403`) once records reach finalized statutory status.
8. **Statutory Deletion Safeguards (BNSS & Karnataka Police Act)**: Deletion of formally registered cases, FIRs, or digital evidence is statutory-prohibited (returns HTTP 400). Only draft cases may be cancelled; cancellation soft-cancels the record status to `"Cancelled"`, preserves physical evidence files, and writes an immutable audit record to the `audit_logs` database table.
9. **Differential Media Authentication (REM-19)**: REST APIs strictly enforce `Authorization: Bearer` headers (rejecting query parameter tokens), while browser `<audio>` streaming accepts validated scoped tokens to support native HTML5 playback controls.
10. **Permanent Audio Storage Policy (REM-09)**: High-bitrate 128 kbps seekable MP3 is committed to storage and database as the sole permanent audio artifact. Temporary uncompressed WAV files are purged post-conversion to optimize disk usage without duplicate WAV retention.
11. **Forensic Evidence Protection & GCS WORM Retention (REM-17)**: Digital evidence integrity is secured via SHA-256 cryptographic hashing upon ingestion and recorded in database audit trails to support Section 63 Bharatiya Sakshya Adhiniyam (BSA 2023) electronic evidence admissibility. Application-level write-once controls prevent overwriting existing blobs or deleting permanent evidence. For production cloud deployments, Google Cloud Storage Object Versioning and a 7-year statutory Write-Once-Read-Many (WORM) bucket retention policy are provisioned via infrastructure configuration scripts (`gcp/setup_gcs_retention.sh`).
12. **Perimeter Defense & Controlled Migrations (REM-16 / REM-18)**: Production CORS restrictions, Google Cloud Armor edge firewall policy, and zero-downtime transactional Alembic database migrations.
13. **Disaster Recovery & Point-in-Time Recovery (REM-24)**: Cloud SQL automated Write-Ahead Log (WAL) archiving enabling <5-minute RPO recovery and operational disaster recovery runbooks.
14. **Workstation Inactivity Protection**: 15-minute idle countdown timer with interactive warning dialog locks unattended police station terminals.
15. **Digital Privacy & Sovereign Compliance**: Scrubbed all personal contact details in favor of official Karnataka State Police emergency helpline (`112 / +91-80-22942222`) and official departmental support (`support@ksp.karnataka.gov.in`).


---

## 🚀 Recent Production Refinements & User Enhancements (Module 3 / Pillar 4)

To satisfy operational Karnataka State Police field requirements, the following targeted refinements were developed and integrated across the Witness Statement Workstation:

### 1. Vector PDF Engine Layout & Text Wrapping (`witnessPdf.js`)
- **Dynamic Multi-Line Law Sections (`ಕಲಂಗಳು: `)**: Replaced static single-line clipping with dynamic line-wrapping and real-time vertical Y-offset calculation, ensuring long IPC/BNS sections never overlap neighboring fields.
- **Full-Width Address Restructuring (`ವಿಳಾಸ: `)**: Shifted the witness address from a constricted half-column layout into a dedicated full-width line below the demographic row, guaranteeing multi-line village, hobli, and taluk addresses print legibly without truncation.
- **Explicit Caste & Occupation Separation**: Provided distinct, standardized spacing for `ಜಾತಿ: ` and `ವೃತ್ತಿ: ` fields according to KSP station register conventions.
- **Strict Compliance with BNSS §180(2)**: Enforced the statutory disclaimer prohibiting witness signatures, rendering only the mandatory right-aligned `ಓ.ಹೇ.ಕೇ.ಸ.ಇ.` formula and the left-aligned `ನನ್ನ ಮುಂದೆ:` Investigating Officer attestation block.

### 2. Ergonomic 1×4 Evidence Grid (`Step5_WitnessEvidenceUpload.jsx`)
- Restructured the evidence category tiles from a 2×2 grid into a streamlined **1×4 horizontal layout**:
  1. *Photo / Visual* (Scene/injury captures)
  2. *Document / Record* (Medical memos, hospital reports)
  3. *Audio / Video* (CCTV & mobile footage)
  4. *Forensic / ID* (Aadhaar, Voter ID, FSL tokens)
- Embedded client-side SHA-256 cryptographic hash computation on file upload to satisfy Section 63 BSA 2023 digital chain-of-custody standards.

### 3. Centered Statement Reference Card & 1×4 Action Grid (`Step6_WitnessFinalizePrint.jsx`)
- **Centered Reference Number Display**: Elevated the generated Statement Reference Number (`WS/{station_code}/{year}/{seq}`) to the dead center of the confirmation card, creating a clean, authoritative visual anchor.
- **Distraction-Free Experience**: Removed the redundant copy button from the reference card.
- **Edge-to-Edge 1×4 Action Grid**: Aligned all four primary workstation actions into an edge-to-edge balanced horizontal button row:
  - `Print Statement PDF` — Direct download of the finalized legal A4 document.
  - `New Witness` — Instant form reset for examining the next witness in the same case.
  - `Witness Registry` — Direct jump to the Station Witness Archive.
  - `Station Dashboard` — Return to the main command console.

### 4. In-Page Supporting Document Inspector (`WitnessRegistryPage.jsx`)
- **Dedicated Actions Column**: Added a direct action column to the Supporting Documents table with an interactive view trigger (`View Document`).
- **Interactive Multi-Format Preview Modal**:
  - Embedded PDF viewer (`<iframe>`) for instant in-browser inspection without leaving the registry or triggering downloads.
  - High-resolution image preview with native aspect ratio preservation.
  - HTML5 media player for audio recordings and video evidence.
- **1-Click SHA-256 Checksum Copy**: Added a one-click copy button next to the truncated cryptographic hash with immediate visual confirmation for court evidence logs.

### 5. Strict Route Isolation & Active Tab Highlighting (`Sidebar.jsx`)
- Replaced permissive path-prefix logic with strict route matching (`location.pathname === item.path`).
- Eliminated duplicate active-state highlighting between the Witness Workstation (`/witness`) and the Witness Registry (`/witness/registry`).

---

## 📄 License & Proprietary Notice

This platform is **Proprietary & Confidential**, developed specifically for the **Karnataka State Police (KSP)**. Unauthorized duplication, dissemination, reverse engineering, or external deployment is strictly prohibited under Indian law.

---

## 🤝 Acknowledgements

- **Karnataka State Police (KSP)** — Domain specifications, Form 145 workflows, and police manual standards.
- **DeepFilterNet Team** — State-of-the-art neural speech enhancement framework.
- **Google DeepMind / Gemini Team** — Multilingual speech-to-text and contextual language intelligence.
- **FastAPI & React Teams** — Modern asynchronous backend and reactive UI architectures.
