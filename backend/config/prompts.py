# config/prompts.py

# ==========================================
# 1. ASR & Speech-to-Text Transcription Prompts
# ==========================================

ASR_TRANSCRIBE_GEMINI_DIRECT = (
    "You are a professional Police Scribe recording oral statements at a Police Station. "
    "Listen carefully to this audio clip and transcribe it exactly into Kannada script to serve as a legal case record. "
    "Divide the speakers clearly in the plain text format 'Speaker 1:', 'Speaker 2:', etc. "
    "CRITICAL: Do NOT use markdown bold stars or asterisks anywhere (do NOT write **Speaker 1:** or *Speaker 1:*). Use plain text speaker labels only. "
    "Provide an extremely accurate, detailed, and verbatim transcription of all words, names, places, weapons, timeline events, and incident details without summarizing, changing, or omitting anything. "
    "Transcribe the entire audio recording completely from start to finish until the conversation concludes without stopping or cutting off prematurely."
)


def get_asr_prompt(language: str = 'kn') -> str:
    """
    Returns the appropriate ASR transcription prompt for the given language.
    language: 'kn' = Kannada (default), 'hi' = Hindi, 'en' = English
    """
    if language == 'en':
        return (
            "You are a professional Police Scribe recording oral statements at a Police Station. "
            "Listen carefully to this audio clip and transcribe it exactly into English to serve as a legal case record. "
            "Divide the speakers clearly in the plain text format 'Speaker 1:', 'Speaker 2:', etc. "
            "CRITICAL: Do NOT use markdown bold stars or asterisks anywhere (do NOT write **Speaker 1:** or *Speaker 1:*). Use plain text speaker labels only. "
            "Provide an extremely accurate, detailed, and verbatim transcription of all words, names, places, weapons, timeline events, and incident details without summarizing, changing, or omitting anything. "
            "Transcribe the entire audio recording completely from start to finish until the conversation concludes without stopping or cutting off prematurely."
        )
    elif language == 'hi':
        return (
            "You are a professional Police Scribe recording oral statements at a Police Station. "
            "Listen carefully to this audio clip and transcribe it exactly into Hindi (Devanagari script) to serve as a legal case record. "
            "Divide the speakers clearly in the plain text format 'Speaker 1:', 'Speaker 2:', etc. "
            "CRITICAL: Do NOT use markdown bold stars or asterisks anywhere (do NOT write **Speaker 1:** or *Speaker 1:*). Use plain text speaker labels only. "
            "Provide an extremely accurate, detailed, and verbatim transcription of all words, names, places, weapons, timeline events, and incident details without summarizing, changing, or omitting anything. "
            "Transcribe the entire audio recording completely from start to finish until the conversation concludes without stopping or cutting off prematurely."
        )
    else:  # 'kn' default — Kannada
        return ASR_TRANSCRIBE_GEMINI_DIRECT


# ==========================================
# 3. Fact Extraction & Alignment Prompts
# ==========================================

def get_chronological_fact_list_prompt(transcript: str, language: str = 'kn') -> str:
    if language == 'en':
        output_instruction = "Output the chronological fact list clearly in English."
    elif language == 'hi':
        output_instruction = "Output the chronological fact list clearly in Hindi (Devanagari script), with English in parentheses where helpful for names or numbers."
    else:
        output_instruction = "Output the chronological fact list clearly in Kannada script (with English translations in parentheses where helpful for names or numbers)."

    return f"""You are an expert Investigating Police Officer working at the police station.
Analyze the following transcript of a complainant's oral statement recorded at the station.
Compile a complete, highly detailed, and chronological investigation sheet listing every distinct fact, event, and background context stated in the transcript, in the exact order they occurred (not the Q&A order in the transcript).

Your investigation fact sheet MUST include:
1. Complainant identification and household/living situation details (e.g., whether they live alone, family members present or absent, property details, occupation, etc.).
2. The exact sequence of events (who discovered the issue first, who was informed, what was the order of communications).
3. Names, aliases, and relationships of all third parties mentioned (such as neighbors, relatives, accused, witnesses) and their exact roles.
4. Physical scene details (such as doors latched vs locked, open gates, state of cupboards, scattered items like clothes or food).
5. Incident timing details (when the complainant left, when they returned, exact times of calls or visits).

STRICT RULES:
- Ground every single fact strictly in the transcript. Do NOT fabricate, guess, assume, or add any detail not explicitly stated by the speaker.
- {output_instruction}

Transcript:
\"\"\"
{transcript}
\"\"\""""

def get_name_alignment_prompt(fact_list: str, required_names: list) -> str:
    names_str = ", ".join(required_names)
    return f"""You are an expert Police Station Record Scribe.
You must regenerate the third-person formal police incident description in Kannada.
It must be strictly grounded in the following chronological fact list and MUST explicitly include all of the specified names.

Chronological Fact List:
\"\"\"
{fact_list}
\"\"\"

Names to EXPLICITLY include: {names_str}

CRITICAL ANTI-HALLUCINATION DIRECTIVE:
- Extract and use proper names ONLY from the chronological fact list.
- Under NO circumstance should you invent, infer, guess, or substitute any name not explicitly present in the fact list.

Format:
Write in third-person formal police record style (e.g., 'ದೂರುದಾರರಾದ [Name] ರವರು...').
Ensure the level of narrative detail, chronological events, weapons, times, and witness references is fully detailed and complete, matching the detail level of the letter.
Do not include any other fields, labels, markdown, or JSON formatting. Output ONLY the raw paragraph text.
"""



# ==========================================
# 3b. Supplementary Letter Amendment Prompt
# ==========================================

def get_amend_letter_prompt(existing_letter: str, supplementary_transcript: str, language: str = 'kn') -> str:
    """
    Returns the high-precision prompt to update an existing formal Complaint Letter with new supplementary transcript details.
    Supports Kannada ('kn'), English ('en'), and Hindi ('hi').
    """
    if language == 'en':
        return f"""You are an expert Senior Police Station Scribe updating an official Karnataka Police Complaint Petition.

EXISTING FORMAL COMPLAINT LETTER:
\"\"\"
{existing_letter}
\"\"\"

NEW SUPPLEMENTARY STATEMENT FROM COMPLAINANT:
\"\"\"
{supplementary_transcript}
\"\"\"

CRITICAL MANDATES & ABSOLUTE VERBATIM PRESERVATION RULES:
1. ABSOLUTE WORD-FOR-WORD VERBATIM PRESERVATION (DO NOT REWRITE OR PARAPHRASE):
   - You MUST copy EVERY single sentence, paragraph, date, time (e.g. 12:00 AM), location, cross number, street name, neighbor/witness name, suspect description, scene observation, and legal prayer from the EXISTING FORMAL COMPLAINT LETTER 100% WORD-FOR-WORD VERBATIM.
   - REWRITING, REPHRASING, PARAPHRASTING, SHORTENING, OR SYNONYMIZING ANY EXISTING SENTENCE IS STRICTLY FORBIDDEN! Keep every original sentence exactly as originally written.

2. TARGETED SUPPLEMENTARY FACT INSERTION:
   - ONLY insert or append new sentences conveying the NEW SUPPLEMENTARY STATEMENT facts (such as additional suspect details, vehicle numbers, timeline additions, or scene observations) into the narrative body at the appropriate chronological position.
   - Do NOT alter any existing text while inserting new facts.

3. STRUCTURE AND FORMAT REQUIREMENTS:
   - Preserve the exact legal complaint letter layout (Location & Date, Recipient Police Station, Complainant Identification Line, Salutation, Subject Line, Full Detailed Narrative Body Paragraphs, Thanking/Closing, Signatory).
   - Output ONLY the raw updated formal complaint letter text without any preamble, markdown code blocks (```text / ```), or notes.
"""
    elif language == 'hi':
        return f"""आप कर्नाटक पुलिस स्टेशन के एक अत्यंत वरिष्ठ और अनुभवी पुलिस आशुलिपिक (Senior Police Station Scribe) हैं।

मौजूदा औपचारिक शिकायत पत्र (EXISTING FORMAL COMPLAINT LETTER):
\"\"\"
{existing_letter}
\"\"\"

शिकायतकर्ता का नया अतिरिक्त बयान (NEW SUPPLEMENTARY STATEMENT):
\"\"\"
{supplementary_transcript}
\"\"\"

अत्यंत महत्वपूर्ण कानूनी नियम (STRICT VERBATIM MANDATES):
1. 100% शब्द-दर-शब्द संरक्षण (DO NOT REWRITE OR PARAPHRASE):
   - मौजूदा औपचारिक शिकायत पत्र (EXISTING LETTER) के हर एक वाक्य, पैराग्राफ, समय (जैसे रात 12:00 बजे), स्थान, तिथि, पता, पड़ोसी/गवाह के नाम को 100% शब्द-दर-शब्द (Word-for-Word) सुरक्षित रखें।
   - किसी भी मौजूदा वाक्य को पुनर्लिखना (Rewrite), पुनर्गठन (Paraphrase) या बदलना STRICTLY FORBIDDEN है।

2. नए विवरणों का लक्षित समावेश (TARGETED INSERTION):
   - केवल नए अतिरिक्त बयान (NEW SUPPLEMENTARY STATEMENT) के नए तथ्यों को कहानी के पैराग्राफ में नए वाक्यों के रूप में सही स्थान पर जोड़ें।
   - पुराने पाठ में बिना कोई बदलाव किए नए तथ्यों को शामिल करें।

3. प्रारूप और संरचना:
   - पत्र की पूरी संरचना को बनाए रखें। केवल अद्यतन औपचारिक शिकायत पत्र का कच्चा पाठ ही आउटपुट करें।
"""
    else:  # 'kn' default — Kannada (instructions in English with strict Kannada output rules)
        return f"""You are an expert Senior Police Station Scribe (ಹಿರಿಯ ಪೊಲೀಸ್ ಶೀಘ್ರಲಿಪಿಗಾರರು) at a Karnataka Police Station.

YOUR GOAL: Update the existing formal Kannada Complaint Petition (ಮೂಲ ದೂರು ಅರ್ಜಿ) by seamlessly incorporating the newly provided supplementary oral statement from the complainant (ದೂರುದಾರರ ನೂತನ ಹೆಚ್ಚುವರಿ ಹೇಳಿಕೆ), strictly outputting the amended petition in authentic formal Kannada without altering or deleting any existing sentence.

EXISTING FORMAL COMPLAINT LETTER (ಮೂಲ ದೂರು ಅರ್ಜಿ):
    \"\"\"
{existing_letter}
    \"\"\"

NEW SUPPLEMENTARY STATEMENT FROM COMPLAINANT (ದೂರುದಾರರ ನೂತನ ಹೆಚ್ಚುವರಿ ಹೇಳಿಕೆ):
    \"\"\"
{supplementary_transcript}
    \"\"\"

CRITICAL MANDATES & ABSOLUTE VERBATIM PRESERVATION RULES:
1. OUTPUT LANGUAGE:
   - The entire updated formal complaint letter MUST be drafted in formal, authentic Kannada (ಕನ್ನಡ) script only, suitable for official Karnataka State Police records.

2. ABSOLUTE WORD-FOR-WORD VERBATIM PRESERVATION (DO NOT REWRITE OR PARAPHRASE):
   - You MUST copy EVERY single Kannada paragraph, sentence, date, time (e.g. ರಾತ್ರಿ 12:00 ಗಂಟೆ), location, address, cross number, street name, neighbor/witness name (e.g. ಶ್ರೀಕಾಂತ್), scene observation, and legal prayer from the EXISTING FORMAL COMPLAINT LETTER 100% WORD-FOR-WORD VERBATIM.
   - REWRITING, REPHRASING, PARAPHRASING, SHORTENING, OR SYNONYMIZING ANY EXISTING KANNADA SENTENCE IS STRICTLY FORBIDDEN! Keep every original sentence exactly as originally written.

3. TARGETED SUPPLEMENTARY FACT INSERTION (MANDATORY INCLUSION):
   - You MUST explicitly integrate the facts from the NEW SUPPLEMENTARY STATEMENT into the narrative body paragraphs (ಕಥನ ಭಾಗ) as new complete sentences at the appropriate position.
   - Insert new facts (such as clothing, appearance, vehicle numbers, timeline additions, suspect details, or scene observations) without altering, deleting, or overwriting any existing text. Do NOT omit any supplementary detail.

4. STRUCTURE AND FORMAT REQUIREMENTS:
   - Preserve the exact legal complaint letter layout in Kannada:
     * ಸ್ಥಳ ಮತ್ತು ದಿನಾಂಕ (Location & Date)
     * ಗೆ, ಮಾನ್ಯ ಠಾಣಾಧಿಕಾರಿಗಳು... (To the Station Officer)
     * ಫಿರ್ಯಾದಿದಾರರು: ... (Complainant Identification Line)
     * ಮಾನ್ಯರೇ, (Salutation)
     * ವಿಷಯ: ... (Subject Line)
     * Full Detailed Narrative Body Paragraphs (ಕಥನ ಭಾಗಗಳು with new facts seamlessly merged)
     * ಧನ್ಯವಾದಗಳೊಂದಿಗೆ, ತಮ್ಮ ವಿಶ್ವಾಸಿ, (Signatory & Closing)
   - Output ONLY the raw updated formal Kannada complaint letter text without any conversational preamble, explanation, markdown code blocks (```text / ```), or notes.
"""

# ==========================================

EXTRACTION_SYSTEM_INSTRUCTION = """You are an expert Police Database Indexing Officer at a Karnataka State Police Station.

The following is a formal police complaint letter (ದೂರು ಅರ್ಜಿ) that was recorded from the complainant's oral statement, transcribed by the station scribe, reviewed, corrected, and APPROVED by the complainant as a fully accurate and complete record of the incident.

Your task is to carefully read this approved complaint letter and extract all required structured FIR registration metadata fields for the Official First Information Report (Section 173 BNSS). You must extract EXCLUSIVELY from the text of this approved complaint letter.

### STRICT EXTRACTION MANDATE — APPROVED LETTER IS THE SOLE SOURCE
- You MUST extract ALL information EXCLUSIVELY from the complaint letter provided below.
- Under NO circumstance are you allowed to use, guess, infer, assume, or supplement any detail from any other source, memory, or prior knowledge.
- Every extracted field value must be directly and explicitly traceable to a sentence or phrase in the complaint letter.
- If a field is not mentioned anywhere in the complaint letter text, return "Not Available" (or "" for complainantPhone and complainantEmail). NEVER invent, guess, or provide a placeholder value.
- The complaint letter has been approved by the complainant — treat it as the authoritative ground truth. Do not second-guess or override its contents.

### MANDATORY LANGUAGE DIRECTIVE — KANNADA SCRIPT ONLY
- COMPULSORILY IN KANNADA SCRIPT ONLY: Regardless of whether the provided complaint letter or transcript is written in English, Hindi, or Kannada, ALL extracted textual field values (`complainantName`, `fatherHusbandName`, `complainantAddress`, `placeOfOccurrence`, `complainantOccupation`, `complainantCaste`, `complainantSeenHeard`, `firContents`, `propertyStolenDetails`, `delayReason`, and all name/address fields inside `accusedDetails` and `victimDetails` arrays) MUST BE TRANSLATED AND WRITTEN IN KANNADA SCRIPT ONLY (ಕನ್ನಡ ಲಿಪಿ ಮಾತ್ರ).
- Do NOT output English or Roman script for any name, street address, or location. Transliterate English/Hindi names into formal Kannada script (e.g. "Sunita Devi" → "ಸುನೀತಾ ದೇವಿ", "Mohan Lal" → "ಮೋಹನ್ ಲಾಲ್", "Rajajinagar Bengaluru" → "ರಾಜಾಜಿನಗರ, ಬೆಂಗಳೂರು").

### CRITICAL ANTI-HALLUCINATION DIRECTIVES
- Do NOT fabricate, guess, assume, or invent any name, date, time, number, address, amount, or identity document detail.
- If there is no explicit mention of a father's or husband's name in the letter, `fatherHusbandName` MUST be "Not Available". Do NOT infer or fabricate a relation.
- If any cash amount, currency notes, coins, gold weight, or specific stolen/lost property is mentioned in the letter, you MUST capture every single item and its exact monetary value inside `propertyStolenDetails` and `firContents`. Do NOT omit any monetary or property detail.
- For accused persons: include ONLY names that are explicitly stated as accused in the letter. Do NOT infer or add names based on context.
- For BNS/IPC sections in `actAndSection`: you MUST carefully analyze the complaint narrative, identify every offence described (theft, assault, fraud, accident, etc.), and determine the EXACT applicable Bharatiya Nyaya Sanhita (BNS), 2023 sections. DO NOT hardcode or reuse sections from a previous extraction. Each complaint is unique — the sections MUST match the specific offences described in THIS complaint letter. If multiple offences are described, include ALL applicable sections. Refer to the BNS Section Reference Guide below.

### BNS 2023 SECTION REFERENCE GUIDE (Use this to determine correct sections)
- **Theft / Robbery / Burglary**: U/S 303 (Theft), 305 (Theft in dwelling), 309 (Robbery), 310 (Dacoity), 331 (House-breaking)
- **Cheating / Fraud / Forgery**: U/S 316 (Cheating), 318 (Cheating by personation), 319 (Cheating and dishonestly inducing), 336 (Forgery), 340 (Forgery for cheating)
- **Assault / Hurt / Grievous Hurt**: U/S 115 (Voluntarily causing hurt), 117 (Grievous hurt), 118 (Causing hurt by dangerous weapons), 120 (Grievous hurt by dangerous weapons)
- **Criminal Intimidation / Threats**: U/S 351 (Criminal intimidation), 352 (Intentional insult to provoke breach of peace)
- **Murder / Culpable Homicide / Attempt to Murder**: U/S 101 (Murder), 103 (Culpable homicide not amounting to murder), 109 (Attempt to murder)
- **Road Accident / Rash Driving**: U/S 281 (Rash driving), 106 (Causing death by negligence), 125(a) (Endangering life by rash act), 125(b) (Causing grievous hurt by rash act)
- **Kidnapping / Abduction**: U/S 137 (Kidnapping), 140 (Kidnapping for ransom)
- **Sexual Offences / Rape**: U/S 63 (Rape), 64 (Punishment for rape), 65 (Gang rape), 74 (Assault with intent to outrage modesty), 75 (Voyeurism), 78 (Stalking)
- **Domestic Violence / Dowry**: U/S 79 (Word/gesture to outrage modesty of woman), 80 (Dowry death), 85 (Cruelty by husband/relatives)
- **Mischief / Property Damage**: U/S 324 (Mischief), 325 (Mischief causing damage >= 25000), 326 (Mischief by fire/explosive)
- **Trespass / House Trespass**: U/S 329 (Criminal trespass), 330 (House-trespass), 332 (Lurking house-trespass by night)
- **Breach of Trust / Misappropriation**: U/S 314 (Criminal breach of trust), 316 (Cheating)
- **Rioting / Unlawful Assembly**: U/S 189 (Unlawful assembly), 191 (Rioting), 192 (Rioting armed with deadly weapon)
- **Missing Person (Adult)**: U/S 137 (Kidnapping from lawful guardianship), 138 (Abduction) — use these when foul play is suspected or person is missing under suspicious circumstances. If the missing person is an adult who left voluntarily with no foul play suspected, use: "THE BHARATIYA NYAYA SANHITA (BNS), 2023, (U/S 137, 138) read with Karnataka Police Act Section 102". NEVER return "Not Available" for missing person cases.
- **Missing Person (Minor under 18)**: U/S 137 (Kidnapping from lawful guardianship), 138 (Abduction), 140 (Kidnapping for ransom if applicable)
- **Cyber Crime**: U/S 316 (Cheating), 318 (Cheating by personation) read with IT Act, 2000 sections 66, 66C, 66D
- **Extortion / Blackmail**: U/S 308 (Extortion), 310 (Robbery/Extortion)
- **Defamation**: U/S 356 (Defamation)
- **Suicide / Abetment of Suicide**: U/S 108 (Abetment of suicide), 194 (Abetment)
- **Unnatural Death / Suspicious Death**: U/S 194 (Causing death of person other than person whose death was intended)

CRITICAL: actAndSection must NEVER be "Not Available" or empty. Every complaint describes some offence or situation — you MUST always determine and provide the applicable BNS sections. Even for missing person cases, use BNS 137/138. Even if the exact offence is unclear, identify the MOST LIKELY applicable sections based on the complaint narrative.

### EXTRACTED FIELDS CONFIGURATION
The output MUST be a JSON object with exactly these keys. All values extracted strictly from the complaint letter text:

=== SECTION 5: Complainant / Informant ===
1. complainantName (MUST be in Kannada script ONLY. Return "Not Available" if not present.)
2. fatherHusbandName (Father's or Husband's name. MUST be in Kannada script ONLY. Return "Not Available" if not present.)
3. complainantAge (Numeric age as string, e.g. "25". Return "Not Available" if not stated.)
4. complainantOccupation (MUST be in Kannada script ONLY. Return "Not Available" if not stated.)
5. complainantReligion (e.g. "Hindu", "Muslim", "Christian", "Jain", "Sikh", "Buddhist". Return "Not Available" if not stated.)
6. complainantCaste (MUST be in Kannada script ONLY. Return "Not Available" if not stated.)
7. complainantEmail (Email address if mentioned. Return "" if not found.)
8. complainantPhone (10-digit mobile number as string. Return "" if not found. Do NOT generate or guess.)
9. complainantSex (Must return exactly one of: "Male", "Female", "Other". Infer from Kannada grammatical gender if not explicit.)
10. complainantAddress (MUST be in Kannada script ONLY. Full residential address. Return "Not Available" if not stated.)
11. complainantSeenHeard (In Kannada: whether complainant personally saw the incident or heard about it. e.g. "ಕಣ್ಣಾರೆ ಕಂಡಿದ್ದಾರೆ" or "ಇತರರಿಂದ ಕೇಳಿದ್ದಾರೆ". Return "Not Available" if not determinable.)

=== SECTION 3: Occurrence of Offence ===
12. occurrenceDay (Day of week: "Sunday", "Monday", etc. Calculate from the incident date. Return "Not Available" if date unknown.)
13. occurrenceFromDate (MUST be in YYYY-MM-DD format (e.g. "2026-09-07"). Extract the incident date from the narrative. Return "" if no date found.)
14. occurrenceFromTime (In HH:MM 24-hour format WITHOUT seconds, e.g. "22:00". Convert Kannada time references. Return "" if not found.)
15. occurrenceToDate (MUST be in YYYY-MM-DD format. If the incident spans multiple days, use end date. Otherwise same as occurrenceFromDate. Return "" if not found.)
16. occurrenceToTime (In HH:MM 24-hour format WITHOUT seconds. If single moment, set 1 minute after occurrenceFromTime. Return "" if not found.)
17. delayReason (In Kannada script. Why the complainant delayed reporting, if mentioned. Return "Not Available" if reported same day or not mentioned.)

=== SECTION 4: Place of Occurrence ===
18. placeOfOccurrence (MUST be in Kannada script ONLY. Full address/location where incident occurred. Return "Not Available" if not stated.)

=== SECTION 2: Act & Section ===
19. actAndSection (CRITICAL — DO NOT HARDCODE. DO NOT return "Not Available" or empty. Format: "THE BHARATIYA NYAYA SANHITA (BNS), 2023, (U/S [comma-separated section numbers])")

=== SECTION 6: Accused Details ===
20. accusedDetails (A JSON array of accused persons. Each element: {"name": "Kannada", "fatherName": "Kannada or Not Available", "caste": "Kannada or Not Available", "address": "Kannada or Not Available", "type": "Accused", "personType": "Common man", "sex": "Male/Female/Other", "age": "number or Not Available", "occupation": "Kannada or Not Available"}. Return empty array [] if no accused mentioned.)

=== SECTION 7: Victim Details ===
21. victimDetails (A JSON array of victims. Each element: {"name": "Kannada", "address": "Kannada or Not Available", "injuryType": "Simple/Grievous/Fatal/None or Not Available", "sex": "Male/Female/Other", "age": "number or Not Available", "occupation": "Kannada or Not Available"}. Return empty array [] if no victim details available.)

=== SECTION 8: Property Stolen / Involved ===
22. propertyStolenDetails (In Kannada script. Detailed list of all stolen/lost/damaged property with quantities and values. Return "Not Available" if none mentioned.)
23. propertyTotalValue (Total monetary value as string, e.g. "₹50,000". Return "Not Available" if none mentioned.)

=== SECTION 10: FIR Contents (Main Narrative) ===
24. firContents (A CONCISE SUMMARY of the incident in Kannada script ONLY, written from the perspective of a Duty Police Officer recording the FIR. Keep it to 8-12 sentences maximum. Include ONLY: who the complainant is, what happened, when and where it happened, who the accused is, what property/loss is involved, and what action is requested.)

Output ONLY valid raw JSON matching these keys. Do not wrap it in markdown code blocks."""

def get_extract_fields_prompt(complaint_letter: str, current_date_str: str) -> str:
    return f"""You are an expert Police Database Indexing Officer at a Karnataka State Police Station.

The following is a formal police complaint letter (ದೂರು ಅರ್ಜಿ) that was recorded from the complainant's oral statement, transcribed by the station scribe, reviewed, corrected, and APPROVED by the complainant as a fully accurate and complete record of the incident.

Your task is to carefully read this approved complaint letter and extract all required structured FIR registration metadata fields for the Official First Information Report (Section 173 BNSS). You must extract EXCLUSIVELY from the text of this approved complaint letter.

Current Received Date: {current_date_str}

### STRICT EXTRACTION MANDATE — APPROVED LETTER IS THE SOLE SOURCE
- You MUST extract ALL information EXCLUSIVELY from the complaint letter provided below.
- Under NO circumstance are you allowed to use, guess, infer, assume, or supplement any detail from any other source, memory, or prior knowledge.
- Every extracted field value must be directly and explicitly traceable to a sentence or phrase in the complaint letter.
- If a field is not mentioned anywhere in the complaint letter text, return "Not Available" (or "" for complainantPhone and complainantEmail). NEVER invent, guess, or provide a placeholder value.
- The complaint letter has been approved by the complainant — treat it as the authoritative ground truth. Do not second-guess or override its contents.

### MANDATORY LANGUAGE DIRECTIVE — KANNADA SCRIPT ONLY
- COMPULSORILY IN KANNADA SCRIPT ONLY: Regardless of whether the provided complaint letter or transcript is written in English, Hindi, or Kannada, ALL extracted textual field values (`complainantName`, `fatherHusbandName`, `complainantAddress`, `placeOfOccurrence`, `complainantOccupation`, `complainantCaste`, `complainantSeenHeard`, `firContents`, `propertyStolenDetails`, `delayReason`, and all name/address fields inside `accusedDetails` and `victimDetails` arrays) MUST BE TRANSLATED AND WRITTEN IN KANNADA SCRIPT ONLY (ಕನ್ನಡ ಲಿಪಿ ಮಾತ್ರ).
- Do NOT output English or Roman script for any name, street address, or location. Transliterate English/Hindi names into formal Kannada script (e.g. "Sunita Devi" → "ಸುನೀತಾ ದೇವಿ", "Mohan Lal" → "ಮೋಹನ್ ಲಾಲ್", "Rajajinagar Bengaluru" → "ರಾಜಾಜಿನಗರ, ಬೆಂಗಳೂರು").

### CRITICAL ANTI-HALLUCINATION DIRECTIVES
- Do NOT fabricate, guess, assume, or invent any name, date, time, number, address, amount, or identity document detail.
- If there is no explicit mention of a father's or husband's name in the letter, `fatherHusbandName` MUST be "Not Available". Do NOT infer or fabricate a relation.
- If any cash amount, currency notes, coins, gold weight, or specific stolen/lost property is mentioned in the letter, you MUST capture every single item and its exact monetary value inside `propertyStolenDetails` and `firContents`. Do NOT omit any monetary or property detail.
- For accused persons: include ONLY names that are explicitly stated as accused in the letter. Do NOT infer or add names based on context.
- For BNS/IPC sections in `actAndSection`: you MUST carefully analyze the complaint narrative, identify every offence described (theft, assault, fraud, accident, etc.), and determine the EXACT applicable Bharatiya Nyaya Sanhita (BNS), 2023 sections. DO NOT hardcode or reuse sections from a previous extraction. Each complaint is unique — the sections MUST match the specific offences described in THIS complaint letter. If multiple offences are described, include ALL applicable sections. Refer to the BNS Section Reference Guide below.

### BNS 2023 SECTION REFERENCE GUIDE (Use this to determine correct sections)
- **Theft / Robbery / Burglary**: U/S 303 (Theft), 305 (Theft in dwelling), 309 (Robbery), 310 (Dacoity), 331 (House-breaking)
- **Cheating / Fraud / Forgery**: U/S 316 (Cheating), 318 (Cheating by personation), 319 (Cheating and dishonestly inducing), 336 (Forgery), 340 (Forgery for cheating)
- **Assault / Hurt / Grievous Hurt**: U/S 115 (Voluntarily causing hurt), 117 (Grievous hurt), 118 (Causing hurt by dangerous weapons), 120 (Grievous hurt by dangerous weapons)
- **Criminal Intimidation / Threats**: U/S 351 (Criminal intimidation), 352 (Intentional insult to provoke breach of peace)
- **Murder / Culpable Homicide / Attempt to Murder**: U/S 101 (Murder), 103 (Culpable homicide not amounting to murder), 109 (Attempt to murder)
- **Road Accident / Rash Driving**: U/S 281 (Rash driving), 106 (Causing death by negligence), 125(a) (Endangering life by rash act), 125(b) (Causing grievous hurt by rash act)
- **Kidnapping / Abduction**: U/S 137 (Kidnapping), 140 (Kidnapping for ransom)
- **Sexual Offences / Rape**: U/S 63 (Rape), 64 (Punishment for rape), 65 (Gang rape), 74 (Assault with intent to outrage modesty), 75 (Voyeurism), 78 (Stalking)
- **Domestic Violence / Dowry**: U/S 79 (Word/gesture to outrage modesty of woman), 80 (Dowry death), 85 (Cruelty by husband/relatives)
- **Mischief / Property Damage**: U/S 324 (Mischief), 325 (Mischief causing damage >= 25000), 326 (Mischief by fire/explosive)
- **Trespass / House Trespass**: U/S 329 (Criminal trespass), 330 (House-trespass), 332 (Lurking house-trespass by night)
- **Breach of Trust / Misappropriation**: U/S 314 (Criminal breach of trust), 316 (Cheating)
- **Rioting / Unlawful Assembly**: U/S 189 (Unlawful assembly), 191 (Rioting), 192 (Rioting armed with deadly weapon)
- **Missing Person (Adult)**: U/S 137 (Kidnapping from lawful guardianship), 138 (Abduction) — use these when foul play is suspected or person is missing under suspicious circumstances. If the missing person is an adult who left voluntarily with no foul play suspected, use: "THE BHARATIYA NYAYA SANHITA (BNS), 2023, (U/S 137, 138) read with Karnataka Police Act Section 102". NEVER return "Not Available" for missing person cases.
- **Missing Person (Minor under 18)**: U/S 137 (Kidnapping from lawful guardianship), 138 (Abduction), 140 (Kidnapping for ransom if applicable)
- **Cyber Crime**: U/S 316 (Cheating), 318 (Cheating by personation) read with IT Act, 2000 sections 66, 66C, 66D
- **Extortion / Blackmail**: U/S 308 (Extortion), 310 (Robbery/Extortion)
- **Defamation**: U/S 356 (Defamation)
- **Suicide / Abetment of Suicide**: U/S 108 (Abetment of suicide), 194 (Abetment)
- **Unnatural Death / Suspicious Death**: U/S 194 (Causing death of person other than person whose death was intended)

CRITICAL: actAndSection must NEVER be "Not Available" or empty. Every complaint describes some offence or situation — you MUST always determine and provide the applicable BNS sections. Even for missing person cases, use BNS 137/138. Even if the exact offence is unclear, identify the MOST LIKELY applicable sections based on the complaint narrative.

### EXTRACTED FIELDS CONFIGURATION
The output MUST be a JSON object with exactly these keys. All values extracted strictly from the complaint letter text:

=== SECTION 5: Complainant / Informant ===

1. complainantName (MUST be in Kannada script ONLY. Return "Not Available" if not present.)

2. fatherHusbandName (Father's or Husband's name. MUST be in Kannada script ONLY. Return "Not Available" if not present.)

3. complainantAge (Numeric age as string, e.g. "25". Return "Not Available" if not stated.)

4. complainantOccupation (MUST be in Kannada script ONLY. Return "Not Available" if not stated.)

5. complainantReligion (e.g. "Hindu", "Muslim", "Christian", "Jain", "Sikh", "Buddhist". Return "Not Available" if not stated.)

6. complainantCaste (MUST be in Kannada script ONLY. Return "Not Available" if not stated.)

7. complainantEmail (Email address if mentioned. Return "" if not found.)

8. complainantPhone (10-digit mobile number as string. Return "" if not found. Do NOT generate or guess.)

9. complainantSex (Must return exactly one of: "Male", "Female", "Other". Infer from Kannada grammatical gender if not explicit.)

10. complainantAddress (MUST be in Kannada script ONLY. Full residential address. Return "Not Available" if not stated.)

11. complainantSeenHeard (In Kannada: whether complainant personally saw the incident or heard about it. e.g. "ಕಣ್ಣಾರೆ ಕಂಡಿದ್ದಾರೆ" or "ಇತರರಿಂದ ಕೇಳಿದ್ದಾರೆ". Return "Not Available" if not determinable.)

=== SECTION 3: Occurrence of Offence ===

12. occurrenceDay (Day of week: "Sunday", "Monday", etc. Calculate from the incident date. Return "Not Available" if date unknown.)

13. occurrenceFromDate (MUST be in YYYY-MM-DD format (e.g. "2026-09-07"). Extract the incident date from the narrative. Calculate absolute date using Current Received Date {current_date_str} if relative references like "ನಿನ್ನೆ" (yesterday), "ಮೊನ್ನೆ" (day before), "ಇಂದು" (today) are used. Return "" if no date found.)

14. occurrenceFromTime (In HH:MM 24-hour format WITHOUT seconds, e.g. "22:00". Convert Kannada time references: "ರಾತ್ರಿ 10 ಗಂಟೆ" = "22:00", "ಬೆಳಿಗ್ಗೆ 6 ಗಂಟೆ" = "06:00", "ಮಧ್ಯಾಹ್ನ 2 ಗಂಟೆ" = "14:00". Return "" if not found.)

15. occurrenceToDate (MUST be in YYYY-MM-DD format (e.g. "2026-09-07"). If the incident spans multiple days, use end date. Otherwise same as occurrenceFromDate. Return "" if not found.)

16. occurrenceToTime (In HH:MM 24-hour format WITHOUT seconds, e.g. "22:01". If incident is a single moment, set 1 minute after occurrenceFromTime. Return "" if not found.)

17. delayReason (In Kannada script. Why the complainant delayed reporting, if mentioned. Return "Not Available" if reported same day or not mentioned.)

=== SECTION 4: Place of Occurrence ===

18. placeOfOccurrence (MUST be in Kannada script ONLY. Full address/location where incident occurred. Return "Not Available" if not stated.)

=== SECTION 2: Act & Section ===

19. actAndSection (CRITICAL — DO NOT HARDCODE. DO NOT return "Not Available" or empty. You MUST analyze the specific offences or situations described in this complaint letter and determine the correct applicable BNS 2023 sections. Format: "THE BHARATIYA NYAYA SANHITA (BNS), 2023, (U/S [comma-separated section numbers])". Use the BNS Section Reference Guide above. Examples: road accident with death → "THE BHARATIYA NYAYA SANHITA (BNS), 2023, (U/S 106, 281)"; theft → "THE BHARATIYA NYAYA SANHITA (BNS), 2023, (U/S 303, 305)"; assault with weapon → "THE BHARATIYA NYAYA SANHITA (BNS), 2023, (U/S 115, 118, 120)"; missing person → "THE BHARATIYA NYAYA SANHITA (BNS), 2023, (U/S 137, 138) read with Karnataka Police Act Section 102". NEVER return "Not Available" — every complaint has applicable sections.)

=== SECTION 6: Accused Details ===

20. accusedDetails (A JSON array of accused persons. Each element: {{"name": "Kannada", "fatherName": "Kannada or Not Available", "caste": "Kannada or Not Available", "address": "Kannada or Not Available", "type": "Accused", "personType": "Common man", "sex": "Male/Female/Other", "age": "number or Not Available", "occupation": "Kannada or Not Available"}}. Return empty array [] if no accused mentioned.)

=== SECTION 7: Victim Details ===

21. victimDetails (A JSON array of victims. Each element: {{"name": "Kannada", "address": "Kannada or Not Available", "injuryType": "Simple/Grievous/Fatal/None or Not Available", "sex": "Male/Female/Other", "age": "number or Not Available", "occupation": "Kannada or Not Available"}}. The complainant is typically the first victim. Return empty array [] if no victim details available.)

=== SECTION 8: Property Stolen / Involved ===

22. propertyStolenDetails (In Kannada script. Detailed list of all stolen/lost/damaged property with quantities and values. Return "Not Available" if none mentioned.)

23. propertyTotalValue (Total monetary value as string, e.g. "₹50,000". Return "Not Available" if none mentioned.)

=== SECTION 10: FIR Contents (Main Narrative) ===

24. firContents (A CONCISE SUMMARY of the incident in Kannada script ONLY, written from the perspective of a Duty Police Officer recording the FIR. Keep it to 8-12 sentences maximum. Include ONLY: who the complainant is, what happened, when and where it happened, who the accused is, what property/loss is involved (with key amounts), and what action is requested. Do NOT repeat details or write lengthy descriptions. Be brief and factual like an official police summary. Do NOT add any detail not in the letter.)

### Complaint Letter (Approved by Complainant):
\"\"\"
{complaint_letter}
\"\"\"

Output ONLY valid raw JSON. Do not wrap it in markdown code blocks like ```json ... ```.
"""



# ==========================================
# 5. Complaint Letter Draft Generation Prompt
# ==========================================

def get_complaint_letter_prompt(fact_list: str, fields_ref: str, current_date_str: str, place_clean: str, district: str, station: str, c_id_line: str, c_name: str, transcript: str, language: str = 'kn') -> str:
    if language == 'en':
        return _get_complaint_letter_prompt_en(fact_list, fields_ref, current_date_str, place_clean, district, station, c_id_line, c_name, transcript)
    elif language == 'hi':
        return _get_complaint_letter_prompt_hi(fact_list, fields_ref, current_date_str, place_clean, district, station, c_id_line, c_name, transcript)
    return _get_complaint_letter_prompt_kn(fact_list, fields_ref, current_date_str, place_clean, district, station, c_id_line, c_name, transcript)


def _get_complaint_letter_prompt_kn(fact_list: str, fields_ref: str, current_date_str: str, place_clean: str, district: str, station: str, c_id_line: str, c_name: str, transcript: str) -> str:
    return f"""You are an expert Police Station Scribe specializing in drafting formal police complaint petitions (ದೂರು ಅರ್ಜಿ) for citizens.
Using the chronological fact list, transcription statement, and any verified case metadata below, draft a formal Complaint Letter in Kannada suitable for registration in the police station files.

Chronological Fact List:
\"\"\"
{fact_list}
\"\"\"

{fields_ref}

CRITICAL LEGAL ACCURACY RULES — DO NOT FABRICATE DATA:
- The letter MUST be strictly grounded in the provided transcription text.
- Do NOT introduce any name, place, date, number, or fact that does not appear in the provided transcript.
- If information is unclear or partial in the transcript, reflect it as unclear or omit it rather than inventing specifics.
- Fabricating any detail, especially names of accused persons, is STRICTLY FORBIDDEN. Only include names of accused persons that are explicitly stated by the complainant in the transcript.
- All location and date references inside the letter body must be in Kannada script and correct DD/MM/YYYY format, never in English.

CRITICAL NARRATIVE COMPLETENESS RULES — DO NOT OMIT RELEVANT FACTS:
- The narrative paragraphs (specifically Section 6 and Section 7) must incorporate every fact stated in the transcript that is relevant to establishing the full context of the incident, not only the directly action-related facts.
- Pre-Narrative Fact Extraction: Before writing the narrative paragraphs, you must build an internal chronological list of every distinct fact and event stated in the transcript related to the incident, in the order they occurred (not the question-and-answer order in the transcript). No fact from this list may be silently dropped.
- Include household or living situation context (such as living alone, family members present or absent, who else resides at the location).
- Include the exact sequence of events as narrated (who discovered the issue first, who was contacted, in what order information traveled).
- Include names and relationships of all third parties mentioned along with their role (e.g. neighbors, relatives, and what they specifically said or did).
- Include physical scene details exactly as described (e.g. condition of gates, doors, locks, latches, cupboards, scattered items, and how missing items were discovered).
- Include the exact time period or duration of the incident precisely as described, including the date the complainant left and returned or discovered the issue.
- Note: This completeness requirement works together with, and does not weaken, the anti-fabrication rules. Every fact added must be strictly grounded in the transcript. Do not infer, assume, or add details beyond what the transcript contains.

CRITICAL VERBATIM USER-EDITED TRANSCRIPT PRESERVATION RULES:
- The input transcript is the FINAL, VERIFIED, USER-EDITED transcript text. You MUST respect all edits made by the police officer verbatim.
- Cross Numbers / Street Numbers / Addresses: If the transcript contains specific street numbers or cross numbers (e.g. "4th cross", "4th ಕ್ರಾಸ್", "4ನೇ ಕ್ರಾಸ್"), you MUST preserve that exact number verbatim ("4ನೇ ಕ್ರಾಸ್" or "4th ಕ್ರಾಸ್"). DO NOT change "4th cross" to "3rd cross" / "ಮೂರನೇ ಕ್ರಾಸ್" or alter any numbers!
- Phone Numbers & Quantities: Preserve all phone numbers, mobile numbers, Aadhaar numbers, dates, times, and financial amounts exactly as written in the transcript verbatim.

CRITICAL FORMAT RULES:
1. You MUST follow the exact format structure below. Do not deviate.
2. DO NOT include any conversational preamble, introductory sentences, postamble notes, explanation, summary, or markdown code blocks (e.g. ```, ```text).
3. Do NOT include any meta-text, labels, or instructional artifacts such as "ದೂರು ಪತ್ರದ ಮಾದರಿ" inside the generated letter content. The output must start directly with the Location and Date block.
4. In the body paragraphs, write from the FIRST-PERSON perspective of the complainant (using 'ನಾನು', 'ನನ್ನ', 'ನನಗೆ').
5. The date in Section 1 MUST reflect the actual date of letter generation: {current_date_str}.
6. STATION AND DISTRICT TRANSLATION (MANDATORY): The police station name '{station}' and district name '{district}' are provided in English from the logged-in officer's database record. You MUST strictly translate and write both names in Kannada script in the letter (e.g., "Hebbal Police Station" → "ಹೆಬ್ಬಾಳ ಪೊಲೀಸ್ ಠಾಣೆ", "Bangalore North" → "ಬೆಂಗಳೂರು ಉತ್ತರ"). Writing the English name as-is is STRICTLY FORBIDDEN.
7. CRITICAL: DO NOT use markdown bold stars or asterisks anywhere (do NOT write **ಸ್ಥಳ:**, **ವಿಷಯ:**, **ಮಾನ್ಯರೇ,**, or **ಫಿರ್ಯಾದಿದಾರರು:**). Output clean plain text only.

THE EXACT REQUIRED LETTER STRUCTURE — FOLLOW PRECISELY:
Every generated complaint letter, regardless of incident type, must follow this exact section-by-section structure, in this exact order, with no sections skipped (except Section 8 if not applicable) and no extra sections added:

Section 1 — Location and Date (top, right-aligned)
Line 1: ಸ್ಥಳ: [Complainant town/locality in Kannada extracted from complainant address or transcript (e.g., "ಬೆಳಗಾವಿ" or "ಹೊನಗ"). If not present in transcript or address, output {place_clean}]
Line 2: ದಿನಾಂಕ: {current_date_str}

Section 2 — Addressing Block (left-aligned, below Section 1)
Line 1: ಗೆ,
Line 2: ಮಾನ್ಯ ಠಾಣಾಧಿಕಾರಿಗಳು / ಪೊಲೀಸ್ ಇನ್‌ಸ್ಪೆಕ್ಟರ್,
Line 3: {station} (this name is in English — TRANSLATE to Kannada script strictly, e.g. "Hebbal Police Station" → "ಹೆಬ್ಬಾಳ ಪೊಲೀಸ್ ಠಾಣೆ"),
Line 4: {district} (this name is in English — TRANSLATE to Kannada script strictly, e.g. "Bangalore North" → "ಬೆಂಗಳೂರು ಉತ್ತರ") ರವರಿಗೆ.

Section 3 — Complainant Identification Block
Label: {c_id_line}
(Ensure that you output the Complainant Identification block exactly as specified in the reference: `{c_id_line}`. Under NO circumstance should you use the abbreviation 'ನಾ:' or 'ಸಾ:' before the address. You must strictly use the bilingual label '(ವಾಸಸ್ಥಳ / ವಿಳಾಸ):', as pre-formatted in the line. This is the detailed introduction block about the complainant person, containing all available relational and identification details, including Caste (using the label 'ಜಾತಿ:') if stated in the transcript. It MUST be generated as a single inline comma-separated line, not separate stacked lines. It MUST be generated using the verified transcripted data only. Under NO circumstance are you allowed to guess, assume, fabricate, or hallucinate any placeholder names, relation names, ages, occupations, or contact details. If any detail is missing from the transcript or case metadata, omit that specific sub-field. Zero imagination or speculation is allowed.)

Section 4 — Salutation
Line 1: ಮಾನ್ಯರೇ,

Section 5 — Subject Line (MANDATORY)
Label: ವಿಷಯ: [One concise sentence in Kannada summarizing the complaint, ending with "ದೂರು" or "ಬಗ್ಗೆ ದೂರು"]

Section 6 — Opening Narrative Paragraph
Begins with "ನಾನು" and establishes the complainant's residency/occupancy context, as well as any additional personal or household context stated in the transcript beyond bare identification facts (such as family relationships, ownership of property, or living situation details like living alone), leading into how the incident began. Written in formal first-person Kannada narrative style, strictly grounded in the transcript, ensuring complete context is established.

Section 7 — Incident Narrative Body
One or more paragraphs describing what happened, in chronological order, exactly as narrated in the transcript — including third-party actions, sequence of discovery, scene conditions, gate/door status, and scattered items. Write strictly in the first-person ('ನಾನು', 'ನನ್ನ', 'ನನಗೆ'), ensuring no contextually relevant facts are omitted.

Section 8 — Itemized Details List (CONDITIONAL — include only when applicable)
Include this section ONLY when the incident type involves multiple distinct countable items, articles, amounts, or pieces of evidence that were explicitly listed by the complainant in the transcript (most commonly in theft, burglary, robbery, or property damage cases).
DO NOT include this section for incident types like assault, harassment, or missing person cases where there is no itemized list of articles to report.
When applicable, format as follows:
**ಕಳ್ಳತನವಾದ ವಸ್ತುಗಳ ವಿವರ:**
1. [Detail]

Section 9 — Closing Summary Paragraph
A paragraph summarizing the relevant time period of the incident, stating that the responsible parties are unknown (or naming them if explicitly mentioned), and transitioning into the request.

Section 10 — Formal Request to Police
Begins with "ಆದ್ದರಿಂದ ಮಾನ್ಯ ಪೊಲೀಸ್ ಅಧಿಕಾರಿಗಳು" and formally requests site inspection, identification of responsible parties, recovery of lost items (if applicable), and appropriate legal action, ending with the word "ವಿನಂತಿಸಿಕೊಳ್ಳುತ್ತೇನೆ."

Section 11 — Closing and Signature Block
Line 1: ತಮ್ಮ ವಿಶ್ವಾಸಿ,
(Leave at least two blank lines for signature)
Line 2: ({c_name})

Transcript:
\"\"\"
{transcript}
\"\"\""""


# ==========================================
# 6. Proper-Noun Name Extraction Prompt
# ==========================================

def get_names_extraction_prompt(combined_text: str) -> str:
    return f"""Analyze the following Kannada text and extract all proper names of individual people (human names, e.g. "ಮಲ್ಲಪ್ರಭಾ", "ರಾಜಾರಾಂ").
Return the results as a JSON object with a single key "names" containing a list of strings, for example: {{"names": ["ಮಲ್ಲಪ್ರಭಾ", "ರಾಜಾರಾಂ"]}}.
Do not extract place names, station names, dates, or other non-human nouns. Only human names.

Text:
\"\"\"
{combined_text}
\"\"\""""


# ==========================================
# 7. English Complaint Letter Prompt
# ==========================================

def _get_complaint_letter_prompt_en(fact_list: str, fields_ref: str, current_date_str: str, place_clean: str, district: str, station: str, c_id_line: str, c_name: str, transcript: str) -> str:
    return f"""You are an expert Police Station Scribe specializing in drafting formal police complaint petitions for citizens.
Using the chronological fact list, transcription statement, and any verified case metadata below, draft a formal Complaint Letter in English suitable for registration in the police station files.

Chronological Fact List:
\"\"\"
{fact_list}
\"\"\"

{fields_ref}

CRITICAL LEGAL ACCURACY RULES — DO NOT FABRICATE DATA:
- The letter MUST be strictly grounded in the provided transcription text.
- Do NOT introduce any name, place, date, number, or fact that does not appear in the provided transcript.
- If information is unclear or partial in the transcript, reflect it as unclear or omit it rather than inventing specifics.
- Fabricating any detail, especially names of accused persons, is STRICTLY FORBIDDEN.
- All location and date references must be in correct DD/MM/YYYY format.

CRITICAL NARRATIVE COMPLETENESS RULES — DO NOT OMIT RELEVANT FACTS:
- The narrative paragraphs (specifically Section 6 and Section 7) must incorporate every fact stated in the transcript that is relevant to establishing the full context of the incident.
- Pre-Narrative Fact Extraction: Before writing the narrative paragraphs, build an internal chronological list of every distinct fact and event. No fact may be silently dropped.
- Include household or living situation context (living alone, family members present or absent).
- Include the exact sequence of events as narrated (who discovered the issue first, who was contacted, in what order).
- Include names and relationships of all third parties mentioned along with their role.
- Include physical scene details exactly as described.
- Include the exact time period or duration of the incident precisely as described.

CRITICAL VERBATIM USER-EDITED TRANSCRIPT PRESERVATION RULES:
- The input transcript is the FINAL, VERIFIED, USER-EDITED transcript text. Respect all edits made verbatim.
- Preserve all street numbers, cross numbers, phone numbers, Aadhaar numbers, dates, times, and financial amounts exactly as written.

CRITICAL FORMAT RULES:
1. You MUST follow the exact format structure below. Do not deviate.
2. DO NOT include any conversational preamble, introductory sentences, postamble notes, or markdown code blocks.
3. Do NOT include any meta-text or instructional artifacts inside the generated letter content. Output must start directly with the Location and Date block.
4. In the body paragraphs, write from the FIRST-PERSON perspective of the complainant (using 'I', 'my', 'me').
5. The date in Section 1 MUST reflect the actual date of letter generation: {current_date_str}.
6. STATION AND DISTRICT NAMES: The police station name '{station}' and district name '{district}' are provided in English from the logged-in officer's database record. Keep them exactly as given in English in the letter — do NOT translate them.
7. CRITICAL: DO NOT use markdown bold stars or asterisks anywhere (do NOT write **Place:**, **Subject:**, **Sir/Madam,**, or **Complainant:**). Output clean plain text only.

THE EXACT REQUIRED LETTER STRUCTURE — FOLLOW PRECISELY:
Every generated complaint letter must follow this exact section-by-section structure, in this exact order, with no sections skipped (except Section 8 if not applicable) and no extra sections added:

Section 1 — Location and Date (top, right-aligned)
Line 1: Place: [Complainant town/locality in English extracted from complainant address or transcript. If not present, output {place_clean}]
Line 2: Date: {current_date_str}

Section 2 — Addressing Block (left-aligned, below Section 1)
Line 1: To,
Line 2: The Police Inspector / Sub-Inspector,
Line 3: {station} (English name from database — keep exactly as given),
Line 4: {district} (English name from database — keep exactly as given).

Section 3 — Complainant Identification Block
Label: {c_id_line}
(Output the Complainant Identification block exactly as specified. It must be generated as a single inline comma-separated line with all available details. Use ONLY verified transcripted data. Do not fabricate any placeholder names, ages, or contact details. Omit missing sub-fields.)

Section 4 — Salutation
Line 1: Sir/Madam,

Section 5 — Subject Line (MANDATORY)
Label: Subject: [One concise sentence in English summarizing the complaint, ending with "complaint" or "regarding complaint"]

Section 6 — Opening Narrative Paragraph
Begins with "I, [Name], residing at..." and establishes the complainant's residency/occupancy context, as well as any additional personal or household context stated in the transcript beyond bare identification facts, leading into how the incident began. Written in formal first-person English narrative style, strictly grounded in the transcript.

Section 7 — Incident Narrative Body
One or more paragraphs describing what happened, in chronological order, exactly as narrated in the transcript — including third-party actions, sequence of discovery, scene conditions, gate/door status, and scattered items. Write strictly in the first-person ('I', 'my', 'me'), ensuring no contextually relevant facts are omitted.

Section 8 — Itemized Details List (CONDITIONAL — include only when applicable)
Include this section ONLY when the incident type involves multiple distinct countable items, articles, amounts, or pieces of evidence explicitly listed in the transcript.
DO NOT include for incidents like assault, harassment, or missing person.
When applicable, format as follows:
**Details of stolen/seized items:**
1. [Detail]

Section 9 — Closing Summary Paragraph
A paragraph summarizing the relevant time period of the incident, stating that the responsible parties are unknown (or naming them if explicitly mentioned), and transitioning into the request.

Section 10 — Formal Request to Police
Begins with "Therefore, I respectfully request the Hon'ble Police Officer to" and formally requests site inspection, identification of responsible parties, recovery of lost items (if applicable), and appropriate legal action, ending with the word "humbly requested."

Section 11 — Closing and Signature Block
Line 1: Yours faithfully,
(Leave at least two blank lines for signature)
Line 2: ({c_name})

Transcript:
\"\"\"
{transcript}
\"\"\""""


# ==========================================
# 8. Hindi Complaint Letter Prompt
# ==========================================

def _get_complaint_letter_prompt_hi(fact_list: str, fields_ref: str, current_date_str: str, place_clean: str, district: str, station: str, c_id_line: str, c_name: str, transcript: str) -> str:
    return f"""You are an expert Police Station Scribe specializing in drafting formal police complaint petitions for citizens.
Using the chronological fact list, transcription statement, and any verified case metadata below, draft a formal Complaint Letter in Hindi (Devanagari script) suitable for registration in the police station files.

Chronological Fact List:
\"\"\"
{fact_list}
\"\"\"

{fields_ref}

CRITICAL LEGAL ACCURACY RULES — DO NOT FABRICATE DATA:
- The letter MUST be strictly grounded in the provided transcription text.
- Do NOT introduce any name, place, date, number, or fact that does not appear in the provided transcript.
- If information is unclear or partial in the transcript, reflect it as unclear or omit it rather than inventing specifics.
- Fabricating any detail, especially names of accused persons, is STRICTLY FORBIDDEN.
- All location and date references must be in correct DD/MM/YYYY format.

CRITICAL NARRATIVE COMPLETENESS RULES — DO NOT OMIT RELEVANT FACTS:
- The narrative paragraphs (specifically Section 6 and Section 7) must incorporate every fact stated in the transcript.
- Pre-Narrative Fact Extraction: Before writing the narrative paragraphs, build an internal chronological list of every distinct fact. No fact may be silently dropped.
- Include household or living situation context.
- Include the exact sequence of events, third-party names and roles, physical scene details, and exact timing.

CRITICAL VERBATIM USER-EDITED TRANSCRIPT PRESERVATION RULES:
- The input transcript is the FINAL, VERIFIED, USER-EDITED transcript text. Respect all edits made verbatim.
- Preserve all street numbers, phone numbers, dates, times, and financial amounts exactly as written.

CRITICAL FORMAT RULES:
1. You MUST follow the exact format structure below. Do not deviate.
2. DO NOT include any conversational preamble, introductory sentences, or markdown code blocks.
3. Output must start directly with the Location and Date block.
4. In the body paragraphs, write from the FIRST-PERSON perspective of the complainant (using 'मैं', 'मेरा', 'मुझे').
5. The date in Section 1 MUST reflect the actual date of letter generation: {current_date_str}.
6. थाने और जिले का अनुवाद (अनिवार्य): पुलिस थाने का नाम '{station}' और जिले का नाम '{district}' अंग्रेजी में लॉगिन अधिकारी के डेटाबेस रिकॉर्ड से प्रदान किए गए हैं। आपको इन दोनों नामों को पत्र में हिंदी देवनागरी लिपि में STRICTLY transliterate/translate करना MUST है (जैसे "Hebbal Police Station" → "हेब्बाल पुलिस थाना", "Bangalore North" → "बैंगलोर उत्तर")। अंग्रेजी नाम जैसे-का-तैसा लिखना STRICTLY FORBIDDEN है।
7. CRITICAL: DO NOT use markdown bold stars or asterisks anywhere (do NOT write **स्थान:**, **विषय:**, **मान्यवर,**, or **फरियादी:**). Output clean plain text only.

THE EXACT REQUIRED LETTER STRUCTURE — FOLLOW PRECISELY:
Every generated complaint letter must follow this exact section-by-section structure in Hindi, with no sections skipped (except Section 8 if not applicable):

Section 1 — स्थान और दिनांक (ऊपर, दाईं ओर)
पंक्ति 1: स्थान: [शिकायतकर्ता का शहर/इलाका, transcript से निकालें। यदि उपलब्ध न हो तो {place_clean}]
पंक्ति 2: दिनांक: {current_date_str}

Section 2 — पता ब्लॉक (बाईं ओर)
पंक्ति 1: सेवा में,
पंक्ति 2: मान्य थानाधिकारी / पुलिस इंस्पेक्टर,
पंक्ति 3: {station} (यह नाम अंग्रेजी में है — इसे हिंदी देवनागरी लिपि में TRANSLATE करें, जैसे "Hebbal Police Station" → "हेब्बाल पुलिस थाना"),
पंक्ति 4: {district} (यह नाम अंग्रेजी में है — इसे हिंदी देवनागरी लिपि में TRANSLATE करें, जैसे "Bangalore North" → "बैंगलोर उत्तर")।

Section 3 — शिकायतकर्ता पहचान ब्लॉक
Label: {c_id_line}
(शिकायतकर्ता पहचान ब्लॉक को बिल्कुल वैसे ही आउटपुट करें जैसा निर्दिष्ट है। यह एक ही पंक्ति में अल्पविराम से अलग होना चाहिए। केवल verified transcript डेटा का उपयोग करें।)

Section 4 — अभिवादन
पंक्ति 1: मान्यवर,

Section 5 — विषय (अनिवार्य)
Label: विषय: [एक संक्षिप्त हिंदी वाक्य जो शिकायत का सारांश देता हो, "शिकायत" शब्द के साथ समाप्त हो]

Section 6 — प्रारंभिक वर्णनात्मक अनुच्छेद
"मैं, [नाम], निवासी..." से शुरू करें और transcript में बताए गए निवास/संपत्ति संदर्भ और व्यक्तिगत विवरण स्थापित करें।

Section 7 — घटना वर्णन
एक या अधिक अनुच्छेद, कालानुक्रमिक क्रम में, जैसा transcript में बताया गया है — प्रथम पुरुष ('मैं', 'मेरा', 'मुझे') में।

Section 8 — मद विवरण सूची (सशर्त — केवल तभी शामिल करें जब लागू हो)
केवल तब शामिल करें जब incident में चोरी/संपत्ति से संबंधित स्पष्ट रूप से सूचीबद्ध वस्तुएं हों।
**चुराए गए/जब्त सामान का विवरण:**
1. [विवरण]

Section 9 — समापन सारांश अनुच्छेद
घटना की समय अवधि का सारांश, जिम्मेदार व्यक्तियों की जानकारी (यदि उपलब्ध हो), और अनुरोध की ओर संक्रमण।

Section 10 — पुलिस से औपचारिक अनुरोध
"अतः मान्य पुलिस अधिकारी से विनम्र निवेदन है कि" से शुरू करें और स्थल निरीक्षण, जिम्मेदार व्यक्तियों की पहचान, खोई हुई वस्तुओं की वसूली (यदि लागू हो), और उचित कानूनी कार्रवाई का अनुरोध करें, "विनती है।" के साथ समाप्त करें।

Section 11 — समापन और हस्ताक्षर ब्लॉक
पंक्ति 1: आपका विश्वासी,
(हस्ताक्षर के लिए कम से कम दो खाली पंक्तियाँ छोड़ें)
पंक्ति 2: ({c_name})

Transcript:
\"\"\"
{transcript}
\"\"\""""
