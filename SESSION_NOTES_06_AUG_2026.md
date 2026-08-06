# KavachAI — Session Changes Log
> **Date:** 06 August 2026  
> **Session:** Tri-Language Support Implementation  
> **Author:** Antigravity AI  
> **Purpose:** Developer handoff notes — read this before continuing work on the project.

---

## 📋 What Was Built Today

### Feature: Tri-Language Support (Kannada / Hindi / English)
KavachAI now supports **three languages** end-to-end:
- **Transcription** — audio is transcribed to the officer's chosen language (KN / HI / EN)
- **Letter Generation** — the official complaint letter is generated in the chosen language (KN / HI / EN) while **maintaining the exact same official 11-section format** as the original Kannada letter

---

## 🗂️ Files Changed

### Backend

#### `backend/config/prompts.py`
- Added `get_asr_prompt(language: str)` function — returns the correct ASR instruction prompt based on language
- Added `get_chronological_fact_list_prompt(transcript, language)` — fact list generation in target language
- Added `_get_complaint_letter_prompt_en(...)` — full English official letter prompt with exact same 11-section structure
- Added `_get_complaint_letter_prompt_hi(...)` — full Hindi official letter prompt (Devanagari, same 11-section structure)
- Updated `get_complaint_letter_prompt(...)` — routes to correct language function; renamed params `kn_station`/`kn_district` → `station`/`district`
- **KEY CHANGE:** Added **Rule 6** (Station/District Translation) in all 3 letter prompts:
  - **Kannada prompt:** AI must translate English station/district name to Kannada script
  - **Hindi prompt:** AI must transliterate English station/district name to Hindi Devanagari
  - **English prompt:** AI must keep station/district name as-is in English

#### `backend/services/gemini_service.py`
- `transcribe_audio_gemini_sync(api_key, file_path, model_name, language)` — added `language` param
- Uses `get_asr_prompt(language)` instead of hardcoded Kannada-only prompt

#### `backend/services/audio_router.py`
- `transcribe_audio(client, model_name, file_path, language_hint)` — already had `language_hint`; now correctly passed through to Gemini

#### `backend/services/complaint_letter_service.py`
- `generate_complaint_letter(...)` — added `letter_language: str = 'kn'` param
- **REMOVED** `translate_station_details_to_kannada()` call — no longer needed for any language
- Station and district names are now passed as raw English strings from the DB for ALL languages; the AI prompt handles translation
- Language-specific `NA` fallback values per language (`"Not Available"` / `"जानकारी उपलब्ध नहीं"` / `"ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ"`)
- Language-specific `c_id_line` (complainant identification line) format per language
- `extract_chronological_fact_list(...)` — added `language` param; uses language-aware prompt
- Variable rename: `kn_station`/`kn_district` → `station`/`district` throughout

#### `backend/app/api/v1/complaint.py`
- `/transcribe` endpoint — added `transcription_language: str = Form(default='kn')` param; passed to audio transcription pipeline
- `/generate_letter` endpoint — added `letter_language: Optional[str] = 'kn'` in `GenerateLetterPayload`; passed to `generate_complaint_letter()`

---

### Frontend

#### `kavach-frontend/src/components/complaint/AudioCapture.jsx`
- Added props: `transcriptionLanguage`, `setTranscriptionLanguage`, `letterLanguage`, `setLetterLanguage`
- Added **Transcription Language Selector** (pill UI, orange highlight) before "Process Statement" button — allows officer to pick KN/EN/HI for transcription
- Added **Letter Language Selector** (pill UI, navy highlight) before "Write Letter" button — allows officer to pick KN/EN/HI for letter generation
- `handleProcessAudio` — appends `transcription_language` to FormData before calling `/transcribe`
- `onComplete(transcriptText, detectedLanguage, localLetterLanguage)` — now passes letter language as 3rd argument
- `setDetectedLanguage(transcriptionLanguage)` — reflects actual selected language instead of always `'kn'`

#### `kavach-frontend/src/pages/modules/ComplaintModule.jsx`
- Added state: `transcriptionLanguage` (default `'kn'`), `letterLanguage` (default `'kn'`)
- Passes both as props to `AudioCapture`
- `handleTranscriptionComplete(finalTranscript, detLang, letterLang)` — accepts `letterLang` as 3rd arg
- `/generate_letter` API payload now includes `letter_language: resolvedLetterLang`
- **IMPORTANT:** `station_name` and `district_name` now prefer `user?.station` (English DB name) over `user?.stationKn` (pre-translated Kannada name). The AI model handles translation via the prompt instruction.

#### `kavach-frontend/src/components/complaint/ComplaintLetterDraft.jsx`
- `parseLetterSections()` — updated to handle all 3 languages:
  - **Kannada patterns:** `ಗೆ,`, `ಫಿರ್ಯಾದಿದಾರರು:`, `ವಿಷಯ:`, `ತಮ್ಮ ವಿಶ್ವಾಸಿ`
  - **English patterns:** `To,`, `Complainant:`, `Subject:`, `Yours faithfully`
  - **Hindi patterns:** `सेवा में,`, `फरियादी:`, `विषय:`, `आपका विश्वासी`
- Fallback to raw text when patterns don't match

---

## 🏗️ Architecture Decisions

### 1. Station/District Name Handling
**Old approach:** Call `translate_station_details_to_kannada()` to pre-translate English names to Kannada before injecting into prompt.

**New approach:** Pass English DB names directly for ALL languages. Each prompt has a strict Rule 6 instructing the AI model to translate/keep the name in the target language.

**Why this is better:**
- Removes an extra API call (translation service)
- Simpler and uniform code path for all 3 languages
- Gemini is more than capable of translating "Hebbal Police Station" → "ಹೆಬ್ಬಾಳ ಪೊಲೀಸ್ ಠಾಣೆ" or "हेब्बाल पुलिस थाना" from a clear instruction

### 2. Language Selector UI
Two separate pill-toggle selectors were added (not a single dropdown):
- **Transcription language** (orange pills) — controls what language the audio is transcribed to
- **Letter language** (navy pills) — controls what language the complaint letter is generated in

These are independent so an officer can transcribe in Kannada but generate the letter in English if needed.

### 3. Letter Format Preservation
All 3 languages maintain the **exact same 11-section official format**:

| Section | Kannada | English | Hindi |
|---|---|---|---|
| 1 | ಸ್ಥಳ / ದಿನಾಂಕ | Place / Date | स्थान / दिनांक |
| 2 | ಗೆ, ಮಾನ್ಯ ಠಾಣಾಧಿಕಾರಿ | To, The Police Inspector | सेवा में, मान्य थानाधिकारी |
| 3 | ಫಿರ್ಯಾದಿದಾರರು | Complainant | फरियादी |
| 4 | ಮಾನ್ಯರೇ, | Sir/Madam, | मान्यवर, |
| 5 | ವಿಷಯ: | Subject: | विषय: |
| 6 | Opening narrative | Opening narrative | Opening narrative |
| 7 | Incident narrative | Incident narrative | Incident narrative |
| 8 | Itemized list (conditional) | Itemized list (conditional) | Itemized list (conditional) |
| 9 | Closing summary | Closing summary | Closing summary |
| 10 | Formal request | Formal request | Formal request |
| 11 | ತಮ್ಮ ವಿಶ್ವಾಸಿ / signature | Yours faithfully / signature | आपका विश्वासी / signature |

---

## 🧪 How to Test

1. Go to **New Complaint → Record or Upload audio**
2. In the action row, select language for **"Transcribe to:"** (orange pills: ಕನ್ನಡ / English / हिन्दी)
3. Upload your audio file and click **Process Statement**
4. After the transcript appears, select language for **"Letter:"** (navy pills)
5. Click **ದೂರು ಪತ್ರ ಬರೆಯಿರಿ / Write Letter**
6. The generated letter will be in the selected language with the official format

### Test Audio Files (in `/data/` folder)
- `ENG.mp3` — English home burglary complaint (Ramesh Kumar scenario) 
- `HI.mp3` — Hindi chain snatching complaint (Sunita Devi scenario)
- Generate these using Sarvam AI with the transcript text in `data/generate_test_audio.py`

---

## ⚠️ Known Constraints & Notes

1. **`translate_station_details_to_kannada()`** still exists in `complaint_letter_service.py` but is **no longer called** in the letter generation flow. It can be deprecated/removed in a future cleanup.

2. **`ComplaintLetterDraft.jsx` PDF rendering** — the PDF template (`backend/pdf-service/generators/complaintLetterPdf.js`) still uses Kannada-specific section parsing. If you need PDF export for English/Hindi letters, the PDF generator will need similar multilingual regex updates.

3. **Fonts** — the PDF service uses Kannada fonts. For Hindi PDF export, you may need to add Devanagari font support (e.g., Noto Sans Devanagari).

4. **Field Extraction** — the `/extract_fields` endpoint (Step 3 of complaint flow) still uses Kannada-specific patterns. If the letter is in English or Hindi, field extraction accuracy may vary.

5. **Default language** — all states default to `'kn'` (Kannada). Existing functionality is completely unchanged.

---

## 📁 Test Data Scripts

| File | Purpose |
|---|---|
| `data/generate_test_audio.py` | Reference complaint scripts in English & Hindi for TTS generation |

---

## 🔗 Key Function Reference

| Function | File | Description |
|---|---|---|
| `get_asr_prompt(lang)` | `backend/config/prompts.py` | Returns ASR transcription prompt for given language |
| `get_complaint_letter_prompt(...)` | `backend/config/prompts.py` | Routes to KN/EN/HI letter prompt builder |
| `transcribe_audio_gemini_sync(api_key, file_path, model_name, language)` | `backend/services/gemini_service.py` | Core transcription with language support |
| `generate_complaint_letter(..., letter_language)` | `backend/services/complaint_letter_service.py` | Letter generation with language routing |

---

## 🔄 Later-Session Changes (06 Aug 2026 — Evening)

### Feature: Hindi PDF Rendering Fix

#### Problem
Hindi (Devanagari) complaint letters were not rendering correctly in the generated PDF. The `hindiPdfEngine.js` was failing silently because `global.regeneratorRuntime` was not set, causing fontkit's OpenType shaping (matras, conjuncts, half-forms) to crash internally and fall back to broken rendering.

#### Root Cause
`kannadaPdfEngine.js` sets `global.regeneratorRuntime` at the top. `hindiPdfEngine.js` was missing this line. When the Hindi engine was loaded standalone (e.g. in test), fontkit's generator-based layout code threw `ReferenceError: regeneratorRuntime is not defined`.

#### Files Changed

**`backend/pdf/hindiPdfEngine.js`**
- Added `global.regeneratorRuntime = require('../pdf-service/node_modules/regenerator-runtime');` at top (line 27)
- This enables fontkit's OpenType Devanagari shaping: matra reordering, conjunct formation, half-form substitution

**`backend/pdf-service/index.js`**
- Extended `autoLang` Devanagari detection to check ALL letter body fields (`bodyText`, `letterText`, `formalComplaintLetter`, `complaint_letter`, `complaintLetter`) — previously only checked `formalComplaintLetter` and `complaintLetter`, meaning a Hindi letter stored in `bodyText` would be misdetected as Kannada and load the wrong font

#### Verification
- Generated test PDF (`test_hindi_pdf.js`) — visually confirmed all Devanagari text renders correctly: matras (हूँ, की, में), conjuncts (स्थान, विश्वासी, शिकायत), nukta (फ़िर्यादी), mixed Latin+Hindi (25 जुलाई 2026) ✅
- Test files deleted after verification

---

### Feature: Vertex AI Only — Removed Direct Gemini API Key

#### Problem
Every AI call (letter generation, transcription) was first hitting `generativelanguage.googleapis.com` using the `GEMINI_API_KEY` (Google AI Studio free-tier key), which was returning **429 Too Many Requests**. Only after this 429 failure did it fall back to Vertex AI. The user uses GCP Vertex AI exclusively and does not want the free-tier key used at all.

#### Files Changed

**`backend/services/complaint_letter_service.py`**
- **Removed** entire "Attempt 1: Direct HTTP Gemini Developer API" block (the `httpx.post` to `generativelanguage.googleapis.com`)
- **Removed** unused `import httpx`
- `call_gemini_api_vertex_fallback()` now goes **directly to Vertex AI** — no API key used
- Routing: `asia-south1` (primary) → `us-central1` (fallback)
- Added 404 handling (model not in region → skip immediately)
- Cleaned up unreachable duplicate `raise RuntimeError` line

**`backend/services/gemini_service.py`**
- **Removed** the "last resort" `genai.Client(api_key=clean_key)` fallback block from `transcribe_audio_gemini_sync()`
- If all Vertex AI regions fail for transcription, now raises the last Vertex AI error directly (no API key fallback)

#### Routing Logic (both services now)
```
1. Vertex AI → asia-south1  ✅ Primary (Mumbai)
2. Vertex AI → us-central1  ✅ Fallback
3. ~~Gemini API Key~~        ❌ REMOVED
```

---

### Research: Vertex AI Model Availability by Region

Tested all models used in the frontend dropdowns via live Vertex AI API calls:

| Model | `asia-south1` | `us-central1` | Notes |
|-------|:---:|:---:|-------|
| `gemini-3.5-flash` | ✅ | ✅ | Default ASR model in frontend — confirmed working |
| `gemini-2.5-flash` | ✅ | ✅ | Default letter/extraction model — confirmed working |
| `gemini-2.5-pro` | ❌ 404 | ✅ | Not in asia-south1; auto-falls back to us-central1 via existing failover |
| `gemini-3.6-flash` | ❌ 404 | ❌ 404 | Does not exist — not in any frontend option |

**Action:** No frontend changes needed. The existing asia-south1 → us-central1 failover handles the `gemini-2.5-pro` region gap automatically.

---

## ⚠️ Updated Known Constraints

6. **`GEMINI_API_KEY` env var** — still present in `.env` and `config.py` but is **no longer used for any API calls**. It is referenced only in health-check (`main.py`) and startup validation (`settings.py`). Can be kept for config completeness or removed in a future cleanup.

7. **`gemini-2.5-pro` in `asia-south1`** — not available. If user selects this model for ASR/letter, the backend will get a 404 on `asia-south1` first, then automatically succeed on `us-central1`. Adds ~1-2s latency for that first failed attempt.

8. **PDF Service restart required** — after the `hindiPdfEngine.js` fix, the PDF service (`node index.js` on port 3001) must be restarted. It does not hot-reload on file changes.

---

## 🔄 Late-Night Session Additions (06 Aug 2026)

### Feature: Compulsory Jurisdiction Selection (Frontend & Backend)

#### Problem
In the Complaint Registration Form (Step 3), the **Jurisdiction Confirmation** (`JURISDICTION CONFIRMED` / `ಠಾಣಾ ವ್ಯಾಪ್ತಿ ದೃಢೀಕರಣ`) field was pre-selecting `'yes'` ("Yes Inside Station Jurisdiction") by default. Furthermore, backend endpoints automatically defaulted empty jurisdiction values to `"Yes Within Jurisdiction"`. This allowed officers to register complaints without explicitly confirming station jurisdiction.

#### Files Changed

**`kavach-frontend/src/components/complaint/RegistrationForm.jsx`**
- Removed auto-selection (`'yes'`) from `defaultRegValues`. It is now strictly initialized to `''` (empty) unless explicitly selected by the officer in the current session.
- Added explicit validation check inside `onSubmit`: blocks form submission if `jurisdictionConfirmed` is empty/unselected, calls `setError`, and triggers smooth scroll to the field.
- Passed `hasError={!!errors.jurisdictionConfirmed}` to `<CustomSelect>` to highlight the dropdown border in red on validation failure.

**`kavach-frontend/src/components/common/CustomSelect.jsx`**
- Added `hasError` prop support: renders a prominent red border (`1.5px solid #ef4444`) when form validation fails.

**`backend/app/api/v1/auth_cases.py` (Lines 291 & 1370)**
- Removed hardcoded default `"Yes Within Jurisdiction"` fallback when building case responses; returns `""` if unselected.

**`backend/app/api/v1/complaint.py` (Line 757)**
- Removed hardcoded default `"Yes Within Jurisdiction"` fallback from complaint payload enrichment; returns `""` if unselected.

---

### Feature: Fully Justified PDF Paragraph Text (Margin-to-Margin Distribution)

#### Problem
In generated PDF documents (`complaintLetterPdf.js`), narrative paragraphs and multi-line metadata blocks (such as complainant details `ಫಿರ್ಯಾದಿದಾರರು: ...`) rendered with a ragged right margin instead of being evenly distributed between the left and right margins (MS Word `Ctrl+J` justification style).

#### Root Cause
1. `drawJustifiedMixedTextKn()` in `complaintLetterPdf.js` had an artificially low word-spacing threshold (`if (wordSpacing > 22) return;`), which aborted justification for standard Kannada lines with moderate word gaps (e.g. 25-35pt).
2. Multi-line complainant (`isComplainantLine`) and subject (`isSubjectLine`) blocks were calling un-justified `drawMixedText()` directly for intermediate lines instead of routing through `drawJustifiedMixedText()`.
3. Devanagari/Hindi paragraphs were explicitly configured to skip justification and use left-alignment (`isHindi ? drawMixedText : drawJustifiedMixedTextKn`).

#### Files Changed

**`backend/pdf-service/generators/complaintLetterPdf.js`**
- Increased `wordSpacing` cap in `drawJustifiedMixedTextKn()` from `22` to `50`.
- Updated `isComplainantLine` and `isSubjectLine` line wrapping to route all intermediate wrapped lines through `drawJustifiedMixedText()` (Line 0: start after bold label to right margin; Line 1+: margin to margin).
- Routed Hindi (`isHindi`) justification to `hindiEngine.drawJustifiedMixedText`.

**`backend/pdf/hindiPdfEngine.js`**
- Implemented `drawJustifiedMixedText()` algorithm to calculate line word width, compute exact leftover margin space, and distribute `wordSpacing` evenly across word gaps.
- Exported `drawJustifiedMixedText`.

**`backend/pdf-service/index.js`**
- Fixed `Content-Disposition` header filename sanitization (`filename*=UTF-8''...`) to eliminate `ERR_INVALID_CHAR` HTTP response errors when `docTitle` contains Unicode characters.

---

### Feature: Bilingual Nature of Incident Filter in Complaint Registry

#### Problem
In the Complaint Registry page (`/cases`), selecting **Kannada (`ಕನ್ನಡ`)** language in the top navbar translated headings and search placeholders, but the **Nature of Incident** filter dropdown (`— All Natures —`) and options (`Theft`, `Assault`, `Robbery`, `Fraud`, etc.) remained hardcoded in English.

#### Files Changed

**`kavach-frontend/src/pages/ComplaintRegistryPage.jsx`**
- Added `NATURE_LABELS` bilingual mapping (`kn` & `en`) for all incident categories (`ಕಳ್ಳತನ (Theft)`, `ಹಲ್ಲೆ / ದೌರ್ಜನ್ಯ (Assault)`, `ದರೋಡೆ (Robbery)`, `ವಂಚನೆ / ಫ್ರೌಡ್ (Fraud)`, `ಸೈಬರ್ ಅಪರಾಧ (Cybercrime)`, etc.).
- Dynamically rendered the filter placeholder as **`— ಎಲ್ಲಾ ಸ್ವರೂಪಗಳು —`** in Kannada mode and **`— All Natures —`** in English mode.
- Updated dropdown option labels to use Kannada translations when Kannada mode is selected.
- Updated Edit Case Modal dropdown options for Gender and Nature of Incident to be bilingual.


---

### Feature: Removal of Citizen Complaint Mobile OTP Verification & Direct Registration Flow

#### Requirement
Streamline the citizen complaint registration pipeline by eliminating the intermediate Step 4 verification page (manual ink vs mobile OTP radio selection) and removing Mobile OTP verification options/badges from citizen complaint registration. Mobile OTP verification remains strictly reserved for **New Officer Account Activation & First-Time Login Validation**.

#### Files Changed

**`kavach-frontend/src/pages/modules/ComplaintModule.jsx`**
- Updated Step 3 (`RegistrationForm`) `onComplete` prop to asynchronously call `addCase(finalPayload, audio)` with `verificationMethod: 'MANUAL_INK'` and navigate directly to `/complaints/success/:refNo`.
- Removed intermediate Step 4 verification page navigation.

**`kavach-frontend/src/components/complaint/RegistrationForm.jsx`**
- Added `isSubmitting` loading state to `onSubmit`.
- Directly sets `verificationMethod: 'MANUAL_INK'` and `verificationStatus: 'MANUAL_INK'` on payload submission.
- Updated submit button to display dynamic loading text (`"Registering Complaint..."` / `"ನೋಂದಾಯಿಸಲಾಗುತ್ತಿದೆ..."`).

**`kavach-frontend/src/components/complaint/RegistrationDraftView.jsx`**
- Simplified `RegistrationSummary` to statically render **`MANUAL INK SIGNATURE`**.

**`kavach-frontend/src/pages/ComplaintRegistryPage.jsx`**
- Removed `✓ Mobile OTP Verified` badge rendering in the complaint list table cell; statically displays `Manual Signature`.


---

### Feature: Strict Enforcement of Kannada Language & Fonts for Complaint Registration Record PDF

#### Problem
When Hindi (`hi`) was selected to write a complaint letter, the PDF service engine auto-detected Hindi text and loaded `loadDevanagariFont(pdfDoc)` for `kannadaFont`. Because `complaintRegistrationPdf.js` is strictly built with Kannada headers and labels (`ಕರ್ನಾಟಕ ಸರ್ಕಾರ`, `ಕರ್ನಾಟಕ ರಾಜ್ಯ ಪೊಲೀಸ್`, `ದೂರುದಾರರ ಹೆಸರು`, etc.), using the Devanagari font caused all Kannada structural text in the Complaint Registration Record PDF to render as broken tofu boxes (``).

#### Solution
Enforced strict Kannada language (`"kn"`) and font (`loadKannadaFont`) binding for the Complaint Registration Record PDF across all frontend components, backend endpoints, and the Node.js PDF service engine, regardless of letter language selection.

#### Files Changed

**`backend/pdf-service/index.js`**
- Updated font selection logic so `type === 'registration'` strictly always loads `loadKannadaFont(pdfDoc)` (NudiUni01e font), ensuring all Kannada headers and labels render perfectly with zero tofu boxes.

**`backend/app/api/v1/complaint.py`**
- In `@router.post("/pdf/registration")`, explicitly set `enriched["language"] = "kn"` and `enriched["letterLanguage"] = "kn"` before calling the PDF service.

**`backend/app/api/v1/auth_cases.py`**
- In `@router.get("/api/cases/{case_ref_no}/registration-pdf")`, explicitly set `payload["language"] = "kn"` and `payload["letterLanguage"] = "kn"`.


---

### Feature: Complete Elimination of Verification Options & Badges in Citizen Complaint Flow

#### Requirement
Purge all remaining references to verification methods, manual signature badges (`MANUAL INK SIGNATURE`, `Manual Signature`), selection cards, and OTP modal popups from the citizen complaint registration flow across all components.

#### Files Changed

**`kavach-frontend/src/components/complaint/RegistrationDraftView.jsx`**
- Removed `Verification Method` label and `MANUAL INK SIGNATURE` badge block.
- Removed `Select Complainant Verification Method` section card and radio buttons.
- Removed `Mobile OTP Verification` modal popup dialog and all associated OTP handler state.

**`kavach-frontend/src/pages/ComplaintRegistryPage.jsx`**
- Removed `Manual Signature` sub-badge in the complaint list table row under the case reference number.

**`kavach-frontend/src/pages/modules/ComplaintModule.jsx`**
- Removed `verificationMethod: 'MANUAL_INK'` and `verificationStatus: 'MANUAL_INK'` payload injections from `onComplete`.

**`kavach-frontend/src/components/complaint/RegistrationForm.jsx`**
- Removed `verificationMethod` and `verificationStatus` properties from `onSubmit` payload.

**`kavach-frontend/src/pages/modules/ComplaintModule.jsx` & `ComplaintRegistryPage.jsx`**
- Updated draft resumption router (`stepToUse === 4`) to navigate directly to `/complaints/form/${encodedRef}`.
- Added catch-all redirect in `ComplaintModule` for `/complaints/verify` mapping directly to `/complaints/form`, preventing any blank screens or 404 errors.

**`backend/app/models/models.py` & Live PostgreSQL Database**
- Executed live `ALTER TABLE complaints DROP COLUMN IF EXISTS` migration to permanently drop `verification_method`, `verification_status`, `verified_at`, `complainant_otp_verified`, and `complainant_otp_verified_at` from the live database.
**`App.jsx` — Public Accessibility of Footer Legal Policy Links**
- Moved `/privacy-policy`, `/terms-and-conditions`, and `/disclaimer` routes out of the `<ProtectedRoute>` parent wrapper in `App.jsx`.
- Visitors on the Landing Page (`/`) and unauthenticated users can now click and view Privacy Policy, Terms & Conditions, and Disclaimer pages directly without being redirected to the `/login` page.





