# config/prompts.py

# ==========================================
# 1. ASR & Speech-to-Text Transcription Prompts
# ==========================================

ASR_TRANSCRIBE_GEMINI_DIRECT = (
    "You are a professional Police Scribe recording oral statements at a Police Station. "
    "Listen carefully to this audio clip and transcribe it exactly into Kannada script to serve as a legal case record. "
    "Divide the speakers clearly in the format 'Speaker 1:', 'Speaker 2:', etc. "
    "Provide an extremely accurate, detailed, and verbatim transcription of all words, names, places, weapons, timeline events, and incident details without summarizing, changing, or omitting anything."
)





# ==========================================
# 3. Fact Extraction & Alignment Prompts
# ==========================================

def get_chronological_fact_list_prompt(transcript: str) -> str:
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
- Output the chronological fact list clearly in Kannada script (with English translations in parentheses where helpful for names or numbers).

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
# 4. Metadata Form Field Extraction Prompt
# ==========================================

def get_extract_fields_prompt(complaint_letter: str, current_date_str: str) -> str:
    return f"""You are an expert Police Database Indexing Officer at a Karnataka State Police Station.

The following is a formal police complaint letter (ದೂರು ಅರ್ಜಿ) that was recorded from the complainant's oral statement, transcribed by the station scribe, reviewed, corrected, and APPROVED by the complainant as a fully accurate and complete record of the incident.

Your task is to carefully read this approved complaint letter and extract all required structured case registration metadata fields for the Police Station Record Management System. You must extract EXCLUSIVELY from the text of this approved complaint letter.

Current Received Date: {current_date_str}

### STRICT EXTRACTION MANDATE — APPROVED LETTER IS THE SOLE SOURCE
- You MUST extract ALL information EXCLUSIVELY from the complaint letter provided below.
- Under NO circumstance are you allowed to use, guess, infer, assume, or supplement any detail from any other source, memory, or prior knowledge.
- Every extracted field value must be directly and explicitly traceable to a sentence or phrase in the complaint letter.
- If a field is not mentioned anywhere in the complaint letter text, return "Not Available" (or "" for mobileNumber). NEVER invent, guess, or provide a placeholder value.
- The complaint letter has been approved by the complainant — treat it as the authoritative ground truth. Do not second-guess or override its contents.

### CRITICAL ANTI-HALLUCINATION DIRECTIVES
- Do NOT fabricate, guess, assume, or invent any name, date, time, number, address, amount, or identity document detail.
- If there is no explicit mention of an Aadhaar, Voter Card, DL, PAN, or other ID number in the letter, the `aadhaarNumber` field MUST be "Not Available". Do NOT generate any number.
- If there is no explicit mention of a father's or husband's name in the letter, `fatherOrHusbandName` MUST be "Not Available". Do NOT infer or fabricate a relation.
- If any cash amount, currency notes, coins, gold weight, or specific stolen/lost property is mentioned in the letter, you MUST capture every single item and its exact monetary value inside `incidentDescription`. Do NOT omit any monetary or property detail.
- For accused persons: include ONLY names that are explicitly stated as accused in the letter. Do NOT infer or add names based on context.

### EXTRACTED FIELDS CONFIGURATION
The output MUST be a flat JSON object with exactly these keys. All values extracted strictly from the complaint letter text:

1. complainantName (In Kannada script if the letter is in Kannada, else in English. Look for the complainant's self-identification section in the letter header or opening paragraph, such as the formal "ನಾನು [Name], ..." or identification block "ಹೆಸರು: [Name]". Return "Not Available" if not present in the letter.)

2. fatherOrHusbandName (In Kannada script if Kannada, else in English. Search the complainant identification block and opening paragraph for relational references such as "ತಂದೆ:" (father), "ಗಂಡ:" (husband), "ಪಿತ:", or phrases like "ತಂದೆಯ ಹೆಸರು [Name]". Return "Not Available" if not present.)

3. age (Extract from the complainant identification block. Look for "ವಯಸ್ಸು:", "ವಯಸ್ಸು [number] ವರ್ಷ", or numeric age stated in the letter. Return "Not Available" if not stated.)

4. gender (Extract from the letter. Look for explicit gender statements or infer from Kannada grammatical gender of verbs and pronouns used in first-person narrative ("ನಾನು" + verb forms). Must return exactly one of: "Male", "Female", "Other".)

5. address (In Kannada script if Kannada, else in English. Extract from the complainant identification block — look for "(ವಾಸಸ್ಥಳ / ವಿಳಾಸ):" label or any residential address stated in the letter. Return "Not Available" if not stated.)

6. mobileNumber (Standard 10-digit number as a string. Search the entire letter for any phone or mobile number explicitly stated. If none found, return "" (empty string). Do NOT generate or guess any number.)

7. incidentDate (In YYYY-MM-DD format. Extract from the incident narrative sections of the letter. Look for explicit calendar dates in DD/MM/YYYY format or Kannada date references. Calculate absolute date using Current Received Date {current_date_str} if a relative reference like "ನಿನ್ನೆ" (yesterday), "ಮೊನ್ನೆ" (day before yesterday), or "ಇಂದು" (today) is used. Return "Not Available" if no date found.)

8. incidentTime (In HH:MM 24-hour format. Extract from the incident narrative. Look for explicit times stated as numbers (e.g., "ರಾತ್ರಿ 10 ಗಂಟೆ" = 22:00, "ಮಧ್ಯಾಹ್ನ 2 ಗಂಟೆ" = 14:00) or time-of-day references with numeric times. Return "Not Available" if no time is found.)

9. incidentLocation (In Kannada script if Kannada, else in English. Extract the specific location where the incident occurred from the narrative sections of the letter — landmark names, area names, road names, or place descriptions. Return "Not Available" if not stated.)

10. incidentNature (Analyze the legal nature of the incident described in the letter and classify into EXACTLY one of these values: "theft", "assault", "cybercrime", "property_dispute", "fraud", "harassment", "accident", "domestic_violence", "missing_person", "other". Classification guide: stolen money/mobile/gold/vehicle → "theft"; physical attack/beating → "assault"; online fraud/UPI scam → "cybercrime" or "fraud"; land/house dispute → "property_dispute"; eve-teasing/stalking → "harassment".)

11. accusedNames (In Kannada script if Kannada, else in English. Extract ONLY the names of persons explicitly identified as accused, suspects, or perpetrators in the letter narrative. Return "Not Available" if no accused names are explicitly mentioned.)

12. witnessNames (In Kannada script if Kannada, else in English. Extract names or roles of any witness, bystander, neighbor, or third party present at the incident as mentioned in the letter. Return "Not Available" if none mentioned.)

13. incidentDescription (A highly detailed, complete, and comprehensive chronological narrative description of the incident in Kannada script ONLY, written from the perspective of a Duty Police Officer recording the case (e.g., "ದೂರುದಾರರಾದ [Complainant Name] ರವರು..."). This narrative MUST incorporate every material fact, event, time reference, location detail, property detail, and person mentioned in the complaint letter's narrative sections. Include all monetary amounts, item descriptions, stolen property details, accused descriptions, and sequence of events exactly as stated in the letter. Do NOT add any detail not present in the letter.)

14. aadhaarNumber (Search the entire letter for any explicit mention of Aadhaar number, Voter ID, PAN card, Driving Licence, or any government identity document number stated by the complainant. Return "Not Available" if no identity document number is found. Do NOT generate or guess any number.)

15. occupation (In Kannada script if Kannada, else in English. Search the complainant identification block and narrative for the complainant's stated profession, job, or occupation — such as "ವೃತ್ತಿ:", "ಖಾಸಗಿ ಕೆಲಸ" (private job), "ಕೃಷಿ" (agriculture), "ವ್ಯಾಪಾರ" (business). Return "Not Available" if not stated.)

### Complaint Letter (Approved by Complainant):
\"\"\"
{complaint_letter}
\"\"\"

Output ONLY valid raw JSON. Do not wrap it in markdown code blocks like ```json ... ```.
"""



# ==========================================
# 5. Complaint Letter Draft Generation Prompt
# ==========================================

def get_complaint_letter_prompt(fact_list: str, fields_ref: str, current_date_str: str, place_clean: str, kn_district: str, kn_station: str, c_id_line: str, c_name: str, transcript: str) -> str:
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

CRITICAL FORMAT RULES:
1. You MUST follow the exact format structure below. Do not deviate.
2. DO NOT include any conversational preamble, introductory sentences, postamble notes, explanation, summary, or markdown code blocks (e.g. ```, ```text).
3. Do NOT include any meta-text, labels, or instructional artifacts such as "ದೂರು ಪತ್ರದ ಮಾದರಿ" inside the generated letter content. The output must start directly with the Location and Date block.
4. In the body paragraphs, write from the FIRST-PERSON perspective of the complainant (using 'ನಾನು', 'ನನ್ನ', 'ನನಗೆ').
5. The date in Section 1 MUST reflect the actual date of letter generation: {current_date_str}.

THE EXACT REQUIRED LETTER STRUCTURE — FOLLOW PRECISELY:
Every generated complaint letter, regardless of incident type, must follow this exact section-by-section structure, in this exact order, with no sections skipped (except Section 8 if not applicable) and no extra sections added:

Section 1 — Location and Date (top, right-aligned)
Line 1: ಸ್ಥಳ: [Complainant town/locality in Kannada extracted from complainant address or transcript (e.g., "ಬೆಳಗಾವಿ" or "ಹೊನಗ"). If not present in transcript or address, output {place_clean}]
Line 2: ದಿನಾಂಕ: {current_date_str}

Section 2 — Addressing Block (left-aligned, below Section 1)
Line 1: ಗೆ,
Line 2: ಮಾನ್ಯ ಠಾಣಾಧಿಕಾರಿಗಳು / ಪೊಲೀಸ್ ಇನ್‌ಸ್ಪೆಕ್ಟರ್,
Line 3: {kn_station},
Line 4: {kn_district} ರವರಿಗೆ.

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
# 7. English-to-Kannada Translation Prompt
# ==========================================


def get_english_to_kannada_translation_gemini_prompt(english_text: str) -> str:
    """
    Returns a Gemini prompt string for translating English police case text
    into formal Kannada script suitable for official police records.
    """
    return f"""You are an expert legal translator for Karnataka Police.
Translate the following English text into formal Kannada script as used in official police case records and FIRs.
Preserve all proper nouns (names, places, organisations) in their transliterated Kannada form.
Do NOT summarise, add, or omit any information. Produce a verbatim translation.
Return only the Kannada translation text — no JSON, no code blocks, no explanations.

English Text:
\"\"\"
{english_text}
\"\"\""""

