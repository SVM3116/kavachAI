import React, { useState, useEffect, useRef } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { resolveDistrictKn } from '../../utils/metaService';
import { CustomDatePicker } from '../../components/common/CustomDatePicker';
import { CustomTimePicker } from '../../components/common/CustomTimePicker';
import {
  AlertCircle, ArrowLeft, ArrowRight, CheckCircle, Edit3, Mic, Save,
  FileText, Loader2, MapPin, Users, Calendar, Clock, Building, Plus, Trash2, Shield, Smartphone, Car, Package
} from 'lucide-react';

export const Step4_PanchanamaDraftEditor = ({
  draftData,
  setDraftData,
  onBack,
  onNext,
  isApproved,
  setIsApproved,
  isSavingDraft,
  panchanamaLanguage = 'kn',
  onSaveDraft
}) => {
  const { language } = useLanguage();

  const panchanamaType = draftData?.panchanama_type || 'spot_panchanama';

  // 1. Common Docket State
  const [docket, setDocket] = useState({
    crime_number: draftData?.crime_number || '',
    crime_year: draftData?.crime_year || new Date().getFullYear(),
    police_station_name: draftData?.police_station_name || '',
    sections_of_law: draftData?.sections_of_law || '',
    inspection_date: draftData?.inspection_date || new Date().toLocaleDateString('en-GB').replace(/\//g, '-'),
    start_time: draftData?.start_time || '10:00 AM',
    end_time: draftData?.end_time || '11:30 AM',
    complainant_info: draftData?.complainant_info || draftData?.complainant_name || ''
  });

  // 2. Type-specific extra docket metadata
  const [docketExtra, setDocketExtra] = useState({
    pf_number: draftData?.pf_number || draftData?.type_specific_data?.pf_number || '',
    seizure_location: draftData?.seizure_location || draftData?.type_specific_data?.seizure_location || '',
    produced_by: draftData?.produced_by || draftData?.type_specific_data?.produced_by || '',
    search_location: draftData?.search_location || draftData?.type_specific_data?.search_location || '',
    possessor_name: draftData?.possessor_name || draftData?.type_specific_data?.possessor_name || '',
    court_name: draftData?.court_name || draftData?.type_specific_data?.court_name || draftData?.type_specific_data?.release_details?.court_name || '',
    court_order_no: draftData?.court_order_no || draftData?.type_specific_data?.court_order_no || draftData?.type_specific_data?.release_details?.court_order_no || '',
    court_order_date: draftData?.court_order_date || draftData?.type_specific_data?.court_order_date || draftData?.type_specific_data?.release_details?.court_order_date || '',
    claimant_name: draftData?.claimant_name || draftData?.type_specific_data?.claimant_name || draftData?.type_specific_data?.release_details?.claimant_name || ''
  });

  // 3. Panch Witnesses State
  const [panchas, setPanchas] = useState(draftData?.panchas && draftData.panchas.length > 0 ? draftData.panchas : [
    {
      panch_order: 1,
      full_name: '',
      age: '',
      caste: '',
      occupation: '',
      address: '',
      mobile_number: ''
    },
    {
      panch_order: 2,
      full_name: '',
      age: '',
      caste: '',
      occupation: '',
      address: '',
      mobile_number: ''
    }
  ]);

  // 4. Narrative Paragraphs (VTU Authentic 3-Paragraph Architecture)
  const [bodyParagraph1, setBodyParagraph1] = useState(
    draftData?.body_paragraph_1 || draftData?.summary_narrative || draftData?.panchanama_text || ''
  );

  const [bodyParagraph2, setBodyParagraph2] = useState(() => {
    if (draftData?.body_paragraph_2) return draftData.body_paragraph_2;
    if (draftData?.spot_observation) return draftData.spot_observation;
    // Synthesize fallback from boundaries if present
    const b = draftData?.boundaries || draftData?.boundaries_data;
    if (b && (b.east || b.west || b.north || b.south)) {
      return `ಸದರಿ ಅಪರಾಧ ಸ್ಥಳ ಇದು ಠಾಣೆ ಹದ್ದಿಯಲ್ಲಿ ಮುಖ್ಯ ರಸ್ತೆಗೆ ಹೊಂದಿಕೊಂಡಿದ್ದು, ಇದರ ನಾಲ್ಕು ಚತುಸ್ಸೀಮೆಗಳು ಕೆಳಕಂಡಂತಿರುತ್ತವೆ:\n• ಪೂರ್ವಕ್ಕೆ: ${b.east || 'ಮುಖ್ಯ ರಸ್ತೆ'}\n• ಪಶ್ಚಿಮಕ್ಕೆ: ${b.west || 'ಖಾಲಿ ಜಾಗ'}\n• ಉತ್ತರಕ್ಕೆ: ${b.north || 'ಕಟ್ಟಡ'}\n• ದಕ್ಷಿಣಕ್ಕೆ: ${b.south || 'ರಸ್ತೆ'}\n• ರಸ್ತೆ ಹಾಗೂ ಭೌತಿಕ ಲಕ್ಷಣಗಳು: ಡಾಂಬರು ರಸ್ತೆ, ಸಾಮಾನ್ಯ ವಾಹನ ಸಂಚಾರವಿರುತ್ತದೆ.\n• ಜಿಪಿಎಸ್ ನಿರ್ದೇಶಾಂಕ: ${draftData?.gps_latitude || '15.8497'}° N, ${draftData?.gps_longitude || '74.4977'}° E\n• ಮುದ್ದೇಮಾಲು ಜಪ್ತಿ: ಯಾವುದೇ ವಸ್ತು ಜಪ್ತು ಮಾಡಿರುವುದಿಲ್ಲ (Nil Seizure).\n• ವಿಧಿವಿಜ್ಞಾನ ಹಾಗೂ ವೀಡಿಯೋಗ್ರಾಫಿ: BNSS ಕಲಂ 105 ರ ಪ್ರಕಾರ ಛಾಯಾಚಿತ್ರ ಹಾಗೂ ಕಚ್ಚಾ ನಕಾಶೆ ತಯಾರಿಸಲಾಗಿದೆ.`;
    }
    return '';
  });

  const [concludingParagraph, setConcludingParagraph] = useState(
    draftData?.concluding_paragraph || draftData?.concluding_statement ||
    'ಈ ಮೇಲ್ಕಂಡ ಪಂಚನಾಮೆಯನ್ನು ಸ್ಥಳದಲ್ಲೇ ಲ್ಯಾಪ್‌ಟಾಪ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿಸಿ, ಪ್ರಿಂಟರ್ ಮೂಲಕ ಮುದ್ರಿಸಿ, ಹಾಜರಿದ್ದ ಪಂಚರಾದ ನಮಗೆ ಕನ್ನಡ ಭಾಷೆಯಲ್ಲಿ ಓದಿ ಹೇಳಿ ತಿಳಿಸಲಾಯಿತು. ಇದರಲ್ಲಿ ದಾಖಲಿಸಿದ ಎಲ್ಲಾ ವಿವರಗಳು ನಾವು ಕಣ್ಣಾರೆ ಕಂಡ ಸತ್ಯ ಸಂಗತಿಗಳಾಗಿದ್ದು, ಇದರಲ್ಲಿ ಯಾವುದೇ ಅಸತ್ಯ ಅಥವಾ ಉತ್ಪ್ರೇಕ್ಷೆ ಇರುವುದಿಲ್ಲವೆಂದು ಒಪ್ಪಿ ನಮ್ಮ ಸ್ವಂತ ಸಹಿಗಳನ್ನು ಹಾಕಿರುತ್ತೇವೆ.'
  );

  // 5. Type-Specific Secondary States
  // Spot:
  const [boundaries, setBoundaries] = useState(draftData?.boundaries || draftData?.boundaries_data || {
    east: '',
    west: '',
    north: '',
    south: ''
  });

  // Vehicle Seizure:
  const [vehicleDetails, setVehicleDetails] = useState(
    draftData?.vehicle_details || draftData?.type_specific_data?.vehicle_details || {
      make_model: '',
      registration_no: '',
      engine_no: '',
      chassis_no: '',
      color_condition: '',
      approx_value: ''
    }
  );

  // Search & Raid / Seizure Articles:
  const [mutualSearchNote, setMutualSearchNote] = useState(
    draftData?.mutual_search_note || draftData?.type_specific_data?.mutual_search_note ||
    'ಪಂಚರ ಮತ್ತು ಪೊಲೀಸ್ ಅಧಿಕಾರಿಗಳ ಪರಸ್ಪರ ಅಂಗಶೋಧನೆ ಮಾಡಲಾಗಿ ಯಾವುದೇ ಸಂಶಯಾಸ್ಪದ ವಸ್ತುಗಳು ಕಂಡುಬಂದಿಲ್ಲವೆಂದು ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಲಾಯಿತು.'
  );
  const [seizedArticles, setSeizedArticles] = useState(
    (draftData?.seized_articles && draftData.seized_articles.length > 0)
      ? draftData.seized_articles
      : ((draftData?.type_specific_data?.seized_articles && draftData.type_specific_data.seized_articles.length > 0)
        ? draftData.type_specific_data.seized_articles
        : [
            { sl_no: 1, item_name: 'ಮಾರಕಾಸ್ತ್ರ / ವಸ್ತು', description: 'ಉದ್ದ 12 ಇಂಚು, ಕಬ್ಬಿಣದ ಅಲಗು, ಮರದ ಹಿಡಿ', mark_seal: "ಇಂಗ್ಲಿಷ್ 'K' ಅಕ್ಷರದ ಮೇಣದ ಮೊಹರು", approx_value: 'ರೂ. 500/-' }
          ])
  );

  // Digital Forensics:
  const [digitalDetails, setDigitalDetails] = useState(
    draftData?.digital_details || draftData?.type_specific_data?.digital_details || {
      device_make_model: '',
      imei_numbers: '',
      sim_details: '',
      screen_condition: '',
      hash_value: ''
    }
  );

  // Property Release (Supurdnama):
  const [releaseDetails, setReleaseDetails] = useState(
    draftData?.release_details || draftData?.type_specific_data?.release_details || {
      court_name: '',
      court_order_no: '',
      court_order_date: '',
      claimant_name: '',
      claimant_address: '',
      property_description: '',
      property_value: '',
      bond_amount: '',
      conditions: ''
    }
  );

  const { user } = useAuth();
  const rawDistrict = docket?.district || draftData?.district || user?.districtKn || user?.district || '';
  const districtKn = resolveDistrictKn(rawDistrict) || rawDistrict;
  const districtEn = user?.district || (rawDistrict && !rawDistrict.match(/[\u0C80-\u0CFF]/) ? rawDistrict : '');
  const dynamicHeaderTitle = (districtKn && districtEn)
    ? `${districtKn} ಜಿಲ್ಲಾ ಪೊಲೀಸ್ (${districtEn.toUpperCase()} DISTRICT POLICE)`
    : (districtKn ? `${districtKn} ಜಿಲ್ಲಾ ಪೊಲೀಸ್` : 'ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಇಲಾಖೆ');
  const defaultOfficerName = draftData?.io_name || draftData?.io_details?.name || (user?.name === 'NIRANJAN' ? 'ನಿರಂಜನ್' : (user?.nameKn || user?.name || ''));
  const defaultOfficerDesig = draftData?.io_designation || draftData?.io_details?.designation || (user?.designation === 'Sub-Inspector' ? 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)' : (user?.designationKn || user?.designation || 'ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)'));

  const [ioName, setIoName] = useState(defaultOfficerName);
  const [ioDesignation, setIoDesignation] = useState(defaultOfficerDesig);

  const prevIoNameRef = useRef(defaultOfficerName);
  const prevIoDesigRef = useRef(defaultOfficerDesig);
  const prevPanchNamesRef = useRef(panchas.map(p => p?.full_name || ''));

  // Handler: Dynamic real-time sync for IO Name across entire Panchanama (prose + docket + signatures)
  const handleIoNameChange = (newName) => {
    const prev = prevIoNameRef.current;
    setIoName(newName);

    if (prev && prev.trim().length >= 2 && newName.trim().length >= 2) {
      setBodyParagraph1(currentB1 => {
        if (currentB1 && currentB1.includes(prev)) {
          return currentB1.split(prev).join(newName);
        }
        return currentB1;
      });
    }
    prevIoNameRef.current = newName;
  };

  // Handler: Dynamic real-time sync for IO Designation across entire Panchanama
  const handleIoDesignationChange = (newDesig) => {
    const prev = prevIoDesigRef.current;
    setIoDesignation(newDesig);

    if (prev && prev.trim().length >= 3 && newDesig.trim().length >= 3) {
      setBodyParagraph1(currentB1 => {
        if (currentB1 && currentB1.includes(prev)) {
          return currentB1.split(prev).join(newDesig);
        }
        return currentB1;
      });
    }
    prevIoDesigRef.current = newDesig;
  };

  // Comprehensive Reactive Hydration when draftData updates from database or parent
  useEffect(() => {
    if (!draftData) return;

    // Synchronize docket fields if draftData has non-empty values that differ
    setDocket(prev => {
      let changed = false;
      const next = { ...prev };
      if (draftData.crime_number && draftData.crime_number !== prev.crime_number) {
        next.crime_number = draftData.crime_number;
        changed = true;
      }
      if (draftData.crime_year && draftData.crime_year !== prev.crime_year) {
        next.crime_year = draftData.crime_year;
        changed = true;
      }
      if (draftData.police_station_name && draftData.police_station_name !== prev.police_station_name) {
        next.police_station_name = draftData.police_station_name;
        changed = true;
      }
      if (draftData.sections_of_law && draftData.sections_of_law !== prev.sections_of_law) {
        next.sections_of_law = draftData.sections_of_law;
        changed = true;
      }
      if (draftData.inspection_date && draftData.inspection_date !== prev.inspection_date) {
        next.inspection_date = draftData.inspection_date;
        changed = true;
      }
      if (draftData.start_time && draftData.start_time !== prev.start_time) {
        next.start_time = draftData.start_time;
        changed = true;
      }
      if (draftData.end_time && draftData.end_time !== prev.end_time) {
        next.end_time = draftData.end_time;
        changed = true;
      }
      const compInfo = draftData.complainant_info || draftData.complainant_name;
      if (compInfo && compInfo !== prev.complainant_info) {
        next.complainant_info = compInfo;
        changed = true;
      }
      return changed ? next : prev;
    });

    if (draftData.panchas && Array.isArray(draftData.panchas) && draftData.panchas.length > 0) {
      setPanchas(prev => {
        const hasIncomingNames = draftData.panchas.some(p => (p.full_name || '').trim());
        const hasCurrentNames = prev.some(p => (p.full_name || '').trim());
        if (hasIncomingNames && (!hasCurrentNames || JSON.stringify(prev) !== JSON.stringify(draftData.panchas))) {
          return draftData.panchas;
        }
        return prev;
      });
    }

    const b1 = (draftData.body_paragraph_1 || draftData.summary_narrative || '').replace(/\*\*/g, '').replace(/\*/g, '').trim();
    if (b1) {
      setBodyParagraph1(prev => (prev.trim() === '' || prev !== b1 ? b1 : prev));
    }

    const b2 = (draftData.body_paragraph_2 || draftData.spot_observation || '').replace(/\*\*/g, '').replace(/\*/g, '').trim();
    if (b2) {
      setBodyParagraph2(prev => (prev.trim() === '' || prev !== b2 ? b2 : prev));
    }

    const conc = (draftData.concluding_paragraph || draftData.concluding_statement || '').replace(/\*\*/g, '').replace(/\*/g, '').trim();
    if (conc) {
      setConcludingParagraph(prev => (prev.trim() === '' || prev !== conc ? conc : prev));
    }

    const bData = draftData.boundaries || draftData.boundaries_data;
    if (bData && typeof bData === 'object' && Object.keys(bData).length > 0) {
      setBoundaries(prev => (JSON.stringify(prev) !== JSON.stringify(bData) ? bData : prev));
    }

    const vData = draftData.vehicle_details || draftData.type_specific_data?.vehicle_details;
    if (vData) {
      setVehicleDetails(prev => (JSON.stringify(prev) !== JSON.stringify(vData) ? vData : prev));
    }

    const sData = draftData.seized_articles || draftData.type_specific_data?.seized_articles || draftData.seizure_items;
    if (sData && Array.isArray(sData) && sData.length > 0) {
      setSeizedArticles(prev => (JSON.stringify(prev) !== JSON.stringify(sData) ? sData : prev));
    }

    const dData = draftData.digital_details || draftData.type_specific_data?.digital_details;
    if (dData) {
      setDigitalDetails(prev => (JSON.stringify(prev) !== JSON.stringify(dData) ? dData : prev));
    }

    const rData = draftData.release_details || draftData.type_specific_data?.release_details;
    if (rData) {
      setReleaseDetails(prev => (JSON.stringify(prev) !== JSON.stringify(rData) ? rData : prev));
    }

    const tData = draftData.type_specific_data || {};
    setDocketExtra(prev => {
      let changed = false;
      const next = { ...prev };
      const fields = [
        'pf_number', 'seizure_location', 'produced_by', 'search_location',
        'possessor_name', 'court_name', 'court_order_no', 'court_order_date', 'claimant_name'
      ];
      for (const f of fields) {
        const val = draftData[f] || tData[f] || tData.release_details?.[f];
        if (val && val !== prev[f]) {
          next[f] = val;
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    if (draftData.io_name && draftData.io_name !== ioName) {
      setIoName(draftData.io_name);
      prevIoNameRef.current = draftData.io_name;
    }
    if (draftData.io_designation && draftData.io_designation !== ioDesignation) {
      setIoDesignation(draftData.io_designation);
      prevIoDesigRef.current = draftData.io_designation;
    }
  }, [draftData]);

  // Reactive IO & Time Sync from individual props
  useEffect(() => {
    if (draftData?.io_name && draftData.io_name !== ioName) {
      setIoName(draftData.io_name);
      prevIoNameRef.current = draftData.io_name;
    }
  }, [draftData?.io_name]);

  useEffect(() => {
    if (draftData?.io_designation && draftData.io_designation !== ioDesignation) {
      setIoDesignation(draftData.io_designation);
      prevIoDesigRef.current = draftData.io_designation;
    }
  }, [draftData?.io_designation]);

  useEffect(() => {
    if (draftData?.start_time && draftData.start_time !== docket.start_time) {
      setDocket(p => ({ ...p, start_time: draftData.start_time }));
    }
  }, [draftData?.start_time]);

  useEffect(() => {
    if (draftData?.end_time && draftData.end_time !== docket.end_time) {
      setDocket(p => ({ ...p, end_time: draftData.end_time }));
    }
  }, [draftData?.end_time]);

  const [ioDetails, setIoDetails] = useState(draftData?.io_details || {
    designation: defaultOfficerDesig,
    station_name: docket.police_station_name || draftData?.police_station_name || ''
  });

  // Keep parent draftData synchronized on every change
  useEffect(() => {
    const typeSpecificData = {
      ...(draftData?.type_specific_data || {}),
      vehicle_details: vehicleDetails,
      seized_articles: seizedArticles,
      digital_details: digitalDetails,
      release_details: releaseDetails,
      pf_number: docketExtra.pf_number,
      seizure_location: docketExtra.seizure_location,
      produced_by: docketExtra.produced_by,
      search_location: docketExtra.search_location,
      possessor_name: docketExtra.possessor_name,
      court_name: docketExtra.court_name,
      court_order_no: docketExtra.court_order_no,
      court_order_date: docketExtra.court_order_date,
      claimant_name: docketExtra.claimant_name,
      mutual_search_note: mutualSearchNote
    };

    setDraftData(prev => ({
      ...prev,
      crime_number: docket.crime_number || prev.crime_number,
      crime_year: docket.crime_year || prev.crime_year,
      police_station_name: docket.police_station_name || prev.police_station_name,
      sections_of_law: docket.sections_of_law || prev.sections_of_law,
      inspection_date: docket.inspection_date || prev.inspection_date,
      start_time: docket.start_time || prev.start_time,
      end_time: docket.end_time || prev.end_time,
      complainant_info: docket.complainant_info || prev.complainant_info,
      complainant_name: docket.complainant_info || prev.complainant_name,
      panchas: (panchas && panchas.length > 0) ? panchas : prev.panchas,
      body_paragraph_1: bodyParagraph1 || prev.body_paragraph_1,
      body_paragraph_2: bodyParagraph2 || prev.body_paragraph_2,
      concluding_paragraph: concludingParagraph || prev.concluding_paragraph,
      summary_narrative: bodyParagraph1 || prev.summary_narrative,
      spot_observation: bodyParagraph2 || prev.spot_observation,
      concluding_statement: concludingParagraph || prev.concluding_statement,
      panchanama_text: `${bodyParagraph1 || prev.body_paragraph_1 || ''}\n\n${bodyParagraph2 || prev.body_paragraph_2 || ''}\n\n${concludingParagraph || prev.concluding_paragraph || ''}`.trim(),
      boundaries: boundaries || prev.boundaries,
      boundaries_data: boundaries || prev.boundaries_data,
      vehicle_details: vehicleDetails || prev.vehicle_details,
      seized_articles: seizedArticles || prev.seized_articles,
      digital_details: digitalDetails || prev.digital_details,
      release_details: releaseDetails || prev.release_details,
      type_specific_data: typeSpecificData,
      pf_number: docketExtra.pf_number || prev.pf_number,
      seizure_location: docketExtra.seizure_location || prev.seizure_location,
      produced_by: docketExtra.produced_by || prev.produced_by,
      search_location: docketExtra.search_location || prev.search_location,
      possessor_name: docketExtra.possessor_name || prev.possessor_name,
      court_name: docketExtra.court_name || prev.court_name,
      court_order_no: docketExtra.court_order_no || prev.court_order_no,
      court_order_date: docketExtra.court_order_date || prev.court_order_date,
      claimant_name: docketExtra.claimant_name || prev.claimant_name,
      mutual_search_note: mutualSearchNote || prev.mutual_search_note,
      io_details: ioDetails,
      io_name: ioName,
      io_designation: ioDesignation
    }));
  }, [
    docket, docketExtra, panchas, bodyParagraph1, bodyParagraph2, concludingParagraph,
    boundaries, vehicleDetails, seizedArticles, digitalDetails, releaseDetails,
    mutualSearchNote, ioDetails, ioName, ioDesignation
  ]);

  const lastSavedDraftStateRef = useRef('');
  const isInitialMountRef = useRef(true);

  // Debounced auto-save to PostgreSQL DB ONLY when officer actually edits draft fields
  useEffect(() => {
    if (!onSaveDraft) return;

    const currentSerialized = JSON.stringify({
      docket,
      docketExtra,
      panchas,
      bodyParagraph1,
      bodyParagraph2,
      concludingParagraph,
      boundaries,
      vehicleDetails,
      seizedArticles,
      digitalDetails,
      releaseDetails,
      mutualSearchNote,
      ioDetails,
      ioName,
      ioDesignation
    });

    if (isInitialMountRef.current) {
      isInitialMountRef.current = false;
      lastSavedDraftStateRef.current = currentSerialized;
      return;
    }

    if (currentSerialized === lastSavedDraftStateRef.current) return; // Only save if actual changes occurred

    // Guard: Never auto-save empty docket or empty paragraphs if incoming draftData had real data
    if (!docket.crime_number && (draftData?.crime_number || draftData?.id)) return;
    if (docket.crime_number === 'Draft' && draftData?.crime_number && draftData.crime_number !== 'Draft') return;
    if (!bodyParagraph1 && (draftData?.body_paragraph_1 || draftData?.summary_narrative)) return;

    const timer = setTimeout(() => {
      lastSavedDraftStateRef.current = currentSerialized;
      const typeSpecificData = {
        ...(draftData?.type_specific_data || {}),
        vehicle_details: vehicleDetails,
        seized_articles: seizedArticles,
        digital_details: digitalDetails,
        release_details: releaseDetails,
        pf_number: docketExtra.pf_number,
        seizure_location: docketExtra.seizure_location,
        produced_by: docketExtra.produced_by,
        search_location: docketExtra.search_location,
        possessor_name: docketExtra.possessor_name,
        court_name: docketExtra.court_name,
        court_order_no: docketExtra.court_order_no,
        court_order_date: docketExtra.court_order_date,
        claimant_name: docketExtra.claimant_name,
        mutual_search_note: mutualSearchNote
      };

      onSaveDraft({
        crime_number: docket.crime_number,
        crime_year: docket.crime_year,
        police_station_name: docket.police_station_name,
        sections_of_law: docket.sections_of_law,
        inspection_date: docket.inspection_date,
        start_time: docket.start_time,
        end_time: docket.end_time,
        complainant_name: docket.complainant_info,
        panchas,
        body_paragraph_1: bodyParagraph1,
        body_paragraph_2: bodyParagraph2,
        concluding_paragraph: concludingParagraph,
        panchanama_text: `${bodyParagraph1}\n\n${bodyParagraph2}\n\n${concludingParagraph}`.trim(),
        boundaries_data: boundaries,
        vehicle_details: vehicleDetails,
        seized_articles: seizedArticles,
        digital_details: digitalDetails,
        release_details: releaseDetails,
        type_specific_data: typeSpecificData,
        io_name: ioName,
        io_designation: ioDesignation,
        draftStep: 4
      }, true);
    }, 1000);

    return () => clearTimeout(timer);
  }, [
    docket, docketExtra, panchas, bodyParagraph1, bodyParagraph2, concludingParagraph,
    boundaries, vehicleDetails, seizedArticles, digitalDetails, releaseDetails,
    mutualSearchNote, ioDetails, ioName, ioDesignation, onSaveDraft
  ]);

  // Panch update handler with real-time dynamic sync into narrative paragraphs
  const handlePanchChange = (index, field, value) => {
    const prevName = prevPanchNamesRef.current[index];

    setPanchas(prev => {
      const updated = [...prev];
      if (!updated[index]) updated[index] = { panch_order: index + 1 };
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });

    if (field === 'full_name') {
      if (prevName && prevName.trim().length >= 3 && value.trim().length >= 3) {
        setBodyParagraph1(currentB1 => {
          if (currentB1 && currentB1.includes(prevName)) {
            return currentB1.split(prevName).join(value);
          }
          return currentB1;
        });
        setBodyParagraph2(currentB2 => {
          if (currentB2 && currentB2.includes(prevName)) {
            return currentB2.split(prevName).join(value);
          }
          return currentB2;
        });
      }
      prevPanchNamesRef.current[index] = value;
    }
  };

  // Seized articles table helpers
  const handleArticleChange = (index, field, value) => {
    setSeizedArticles(prev => {
      const updated = [...prev];
      if (!updated[index]) updated[index] = { sl_no: index + 1 };
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleAddArticleRow = () => {
    setSeizedArticles(prev => [
      ...prev,
      { sl_no: prev.length + 1, item_name: '', description: '', mark_seal: '', approx_value: '' }
    ]);
  };

  const handleRemoveArticleRow = (index) => {
    if (seizedArticles.length <= 1) return;
    setSeizedArticles(prev => prev.filter((_, i) => i !== index).map((item, i) => ({ ...item, sl_no: i + 1 })));
  };

  const handleApprove = () => {
    setIsApproved(true);
  };

  const handleEditAgain = () => {
    setIsApproved(false);
  };

  // Type-specific display metadata
  const typeTitles = {
    spot_panchanama: {
      kn: 'ಸ್ಥಳ ಪಂಚನಾಮೆ',
      en: 'SPOT PANCHANAMA',
      section: 'Sec 176 BNSS / Sec 100 CrPC',
      card4Title: '4. ಸ್ಥಳದ ಪರಿಶೀಲನೆ ಹಾಗೂ ಚಕ್‌ಬಂದಿ (Spot Dimensions & Boundaries)'
    },
    seizure_panchanama: {
      kn: 'ವಾಹನ ಜಪ್ತಿ ಪಂಚನಾಮೆ',
      en: 'VEHICLE SEIZURE PANCHANAMA',
      section: 'Sec 105 BNSS / Sec 102 CrPC',
      card4Title: '4. ವಾಹನದ ತಾಂತ್ರಿಕ ಹಾಗೂ ನೋಂದಣಿ ವಿವರ (Vehicle Specifications)'
    },
    search_raid_panchanama: {
      kn: 'ಶೋಧನಾ ಹಾಗೂ ಜಪ್ತಿ ಪಂಚನಾಮೆ',
      en: 'SEARCH & RECOVERY PANCHANAMA',
      section: 'Sec 103, 105 & 185 BNSS',
      card4Title: '4. ಜಪ್ತು ಮಾಡಿದ ಸ್ವತ್ತುಗಳ ಪಟ್ಟಿ (Seized Articles Inventory)'
    },
    digital_panchanama: {
      kn: 'ಡಿಜಿಟಲ್ ಸಾಕ್ಷ್ಯ ಜಪ್ತಿ ಪಂಚನಾಮೆ',
      en: 'DIGITAL EVIDENCE SEIZURE PANCHANAMA',
      section: 'Sec 63 BSA & 105 BNSS',
      card4Title: '4. ಡಿಜಿಟಲ್ ಹಾಗೂ ವಿಧಿವಿಜ್ಞಾನ ವಿವರಗಳು (Hardware & Forensic Technical Specs)'
    },
    property_release_panchanama: {
      kn: 'ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ ಪಂಚನಾಮೆ',
      en: 'PROPERTY RELEASE / SUPURDNAMA PANCHANAMA',
      section: 'Sec 497 / 503 BNSS',
      card4Title: '4. ಮುದ್ದೇಮಾಲು ಬಿಡುಗಡೆ ಹಾಗೂ ಸುಪರ್ದನಾಮಾ ವಿವರ (Property Handover & Supurdnama)'
    }
  };

  const currentTypeInfo = typeTitles[panchanamaType] || typeTitles.spot_panchanama;

  const cleanHeader = (text) => {
    if (!text) return '';
    return String(text)
      .replace(/^\s*(\*\*)?([೧1]\s*[\.\:\-]\s*|)(ಪ್ರಾರಂಭಿಕ ನಿವೇದನೆ|STATUTORY INVOCATION)[^\n]*(\*\*)?\s*[\:\-]?\s*/i, '')
      .replace(/^\s*(\*\*)?([೨2]\s*[\.\:\-]\s*|)(ಸ್ಥಳ ಪರಿಶೀಲನೆ|SCENE FORENSICS)[^\n]*(\*\*)?\s*[\:\-]?\s*/i, '')
      .replace(/^\s*(\*\*)?([೩3]\s*[\.\:\-]\s*|)(ಮುಕ್ತಾಯ|CONCLUDING ATTESTATION)[^\n]*(\*\*)?\s*[\:\-]?\s*/i, '')
      .trim();
  };

  const renderFormattedBodyParagraph2 = (text) => {
    if (!text) return null;
    const lines = String(text).replace(/\r\n/g, '\n').split('\n');
    return lines.map((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return <div key={idx} style={{ height: '6px' }} />;
      const isBullet = trimmed.startsWith('•') || trimmed.startsWith('*') || (trimmed.startsWith('-') && !trimmed.startsWith('---'));
      if (isBullet) {
        const clean = trimmed.replace(/^[•\*\-]\s*/, '').trim();
        const colonIdx = clean.indexOf(':');
        if (colonIdx !== -1 && colonIdx < 50) {
          const label = clean.substring(0, colonIdx + 1);
          const rest = clean.substring(colonIdx + 1).trim();
          return (
            <div key={idx} style={{ margin: '4px 0', paddingLeft: '1.25rem', textIndent: '-1.25rem', lineHeight: '1.7', textAlign: 'justify' }}>
              <strong style={{ color: '#0f172a' }}>• {label}</strong> {rest ? <span style={{ color: '#334155' }}>{rest}</span> : null}
            </div>
          );
        } else {
          return (
            <div key={idx} style={{ margin: '4px 0', paddingLeft: '1.25rem', textIndent: '-1.25rem', lineHeight: '1.7', textAlign: 'justify' }}>
              <strong style={{ color: '#0f172a' }}>• </strong> <span style={{ color: '#334155' }}>{clean}</span>
            </div>
          );
        }
      }
      return (
        <p key={idx} style={{ margin: '6px 0', lineHeight: '1.8', textAlign: 'justify', color: '#1e293b' }}>
          {trimmed}
        </p>
      );
    });
  };

  return (
    <div style={{ width: '100%' }}>
      <style>{`
        .letter-grid-container {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
          gap: 1.5rem;
          align-items: start;
        }

        .section-editor-panel {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
          max-height: 80vh;
          overflow-y: auto;
          padding-right: 6px;
        }

        .section-card {
          background: #ffffff;
          border: 1px solid var(--color-border);
          border-radius: 12px;
          padding: 1.25rem;
          box-shadow: var(--box-shadow-subtle);
          transition: all 0.2s ease;
        }

        .section-card.disabled-section {
          opacity: 0.65;
          pointer-events: none;
          background-color: #f8fafc;
        }

        .draft-preview-panel {
          background-color: #1e293b !important;
          border: 1px solid #334155 !important;
          border-radius: 12px !important;
          padding: 1.5rem !important;
          box-shadow: var(--box-shadow-subtle) !important;
          display: flex !important;
          justify-content: center !important;
          align-items: flex-start !important;
          max-height: 80vh !important;
          overflow-y: auto !important;
          width: 100% !important;
        }

        .paper-document {
          background-color: #ffffff !important;
          color: #0f172a !important;
          padding: 3rem 2.5rem !important;
          width: 100% !important;
          max-width: 210mm !important;
          min-height: 297mm !important;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35) !important;
          font-family: 'Noto Sans Kannada', 'Noto Serif Kannada', 'Times New Roman', Times, serif !important;
          font-size: 13px !important;
          line-height: 1.8 !important;
          text-align: left !important;
          box-sizing: border-box !important;
          border-radius: 4px;
        }

        .preview-table {
          width: 100%;
          border-collapse: collapse;
          border: 1px solid #000000;
          font-size: 12px;
          margin-top: 6px;
        }

        .preview-table th, .preview-table td {
          border: 1px solid #000000;
          padding: 6px 10px;
          line-height: 1.5;
        }

        .preview-table th {
          background-color: #f1f5f9;
          font-weight: 800;
        }

        @media (max-width: 1024px) {
          .letter-grid-container {
            grid-template-columns: 1fr;
          }
          .section-editor-panel {
            max-height: none;
          }
          .draft-preview-panel {
            max-height: none !important;
            padding: 0.75rem !important;
          }
          .paper-document {
            padding: 1.5rem 1rem !important;
            font-size: 12px !important;
          }
        }
      `}</style>
      
      {/* ── Top Official Notice Banner ──────────────── */}
      <div className="no-print" style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        backgroundColor: isApproved ? '#f0fdf4' : 'var(--color-saffron-pale)', 
        border: `1px solid ${isApproved ? '#bbf7d0' : 'rgba(212, 134, 11, 0.2)'}`, 
        padding: '0.85rem 1.25rem', 
        borderRadius: 'var(--border-radius)',
        marginBottom: '1rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isApproved ? (
            <CheckCircle size={18} style={{ color: '#16a34a', flexShrink: 0 }} />
          ) : (
            <AlertCircle size={18} style={{ color: 'var(--color-saffron)', flexShrink: 0 }} />
          )}
          <span style={{ fontSize: '13px', fontWeight: '600', color: isApproved ? '#15803d' : 'var(--color-navy)', textAlign: 'left' }}>
            {isApproved ? (
              language === 'kn' 
                ? `✓ ${currentTypeInfo.kn} ಕರಡನ್ನು ಅನುಮೋದಿಸಲಾಗಿದೆ. ಎಡಭಾಗದ ವಿವರಗಳನ್ನು ಮುಚ್ಚಲಾಗಿದೆ. ಮುಂದುವರಿಯಲು "ಮುಂದೆ: ಪಂಚರ ಶಾಸನಬದ್ಧ ದಾಖಲೆಗಳು" ಕ್ಲಿಕ್ ಮಾಡಿ.`
                : `✓ ${currentTypeInfo.en} draft approved. Input fields are locked. Click "Next: Panch Statutory Documents" to proceed.`
            ) : (
              language === 'kn' 
                ? `ಅಧಿಕೃತ ಕರ್ನಾಟಕ ಪೊಲೀಸ್: ${currentTypeInfo.kn} (${currentTypeInfo.section}). ಎಡಭಾಗದಲ್ಲಿ ತಿದ್ದುಪಡಿಗಳನ್ನು ಮಾಡಿ, ನಂತರ "ಪಂಚನಾಮೆ ಅನುಮೋದಿಸಿ" ಕ್ಲಿಕ್ ಮಾಡಿ.` 
                : `Official Karnataka Police: ${currentTypeInfo.en} (${currentTypeInfo.section}). Edit sections on the left, then click "Approve Panchanama".`
            )}
          </span>
        </div>
        {isSavingDraft && (
          <span style={{ fontSize: '11.5px', color: '#b45309', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: '600' }}>
            <Loader2 size={12} style={{ animation: 'spin 1s infinite linear' }} />
            <span>Auto-saving to database...</span>
          </span>
        )}
      </div>

      {/* ── Two-Column Interactive Split-Screen Layout ── */}
      <div className="letter-grid-container">
        
        {/* ══════════════════════════════════════════════════════════════════════
            LEFT PANEL: CATEGORIZED STRUCTURED INPUT CARDS
            ══════════════════════════════════════════════════════════════════════ */}
        <div className="section-editor-panel">
          
          {/* Card 1: Docket & Timings */}
          <div className={`section-card ${isApproved ? 'disabled-section' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
              <Building size={16} style={{ color: 'var(--color-saffron)' }} />
              <h4 style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
                1. {language === 'kn' ? 'ಮೊಕದ್ದಮೆ ವಿವರ ಹಾಗೂ ಸಮಯ' : 'Docket & Timings'}
              </h4>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಗುನ್ನೆ ನಂ. / ವರ್ಷ (Crime No)</label>
                <input
                  type="text"
                  value={docket.crime_number}
                  onChange={(e) => setDocket(p => ({ ...p, crime_number: e.target.value }))}
                  style={{ width: '100%', height: '48px', minHeight: '48px', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ದಿನಾಂಕ (Date)</label>
                <CustomDatePicker
                  value={docket.inspection_date}
                  onChange={(val) => setDocket(p => ({ ...p, inspection_date: val }))}
                  placeholder="ದಿನಾಂಕ ಆಯ್ಕೆಮಾಡಿ"
                  buttonStyle={{ height: '48px', minHeight: '48px', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '10px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಕಲಂಗಳು (Sections of Law)</label>
              <input
                type="text"
                value={docket.sections_of_law}
                onChange={(e) => setDocket(p => ({ ...p, sections_of_law: e.target.value }))}
                style={{ width: '100%', height: '48px', minHeight: '48px', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಪ್ರಾರಂಭಿಸಿದ ಸಮಯ (Start Time)</label>
                <CustomTimePicker
                  value={docket.start_time}
                  format="12h"
                  placeholder="10:00 AM"
                  onChange={(val) => setDocket(p => ({ ...p, start_time: val }))}
                  buttonStyle={{ height: '48px', minHeight: '48px', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಮುಕ್ತಾಯದ ಸಮಯ (End Time)</label>
                <CustomTimePicker
                  value={docket.end_time}
                  format="12h"
                  placeholder="11:30 AM"
                  onChange={(val) => setDocket(p => ({ ...p, end_time: val }))}
                  buttonStyle={{ height: '48px', minHeight: '48px', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ತನಿಖಾಧಿಕಾರಿ ಹೆಸರು (IO Name)</label>
                <input
                  id="io-name-input"
                  type="text"
                  value={ioName}
                  placeholder="ಉದಾ: ನಿರಂಜನ್ ಎಂ"
                  onChange={(e) => handleIoNameChange(e.target.value)}
                  style={{ width: '100%', height: '48px', minHeight: '48px', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ತನಿಖಾಧಿಕಾರಿ ಹುದ್ದೆ (IO Designation)</label>
                <input
                  id="io-desig-input"
                  type="text"
                  value={ioDesignation}
                  placeholder="ಉದಾ: ಪೊಲೀಸ್ ಉಪ-ನಿರೀಕ್ಷಕರು (PSI)"
                  onChange={(e) => handleIoDesignationChange(e.target.value)}
                  style={{ width: '100%', height: '48px', minHeight: '48px', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
            </div>

            {/* Type-Specific Docket Fields */}
            {panchanamaType === 'spot_panchanama' && (
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಫಿರ್ಯಾದಿ / ಸ್ಥಳ ತೋರಿಸಿದವರು (Complainant / Spot Shower)</label>
                <input
                  type="text"
                  value={docket.complainant_info}
                  onChange={(e) => setDocket(p => ({ ...p, complainant_info: e.target.value }))}
                  style={{ width: '100%', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                />
              </div>
            )}

            {panchanamaType === 'seizure_panchanama' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '6px' }}>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಪಿ.ಎಫ್. ಸಂಖ್ಯೆ (Property Form PF No.)</label>
                  <input
                    type="text"
                    value={docketExtra.pf_number}
                    placeholder="ಉದಾ: PF No. 42/2024"
                    onChange={(e) => setDocketExtra(p => ({ ...p, pf_number: e.target.value }))}
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ವಶಕ್ಕೆ ಪಡೆದ ಸ್ಥಳ (Seizure Location)</label>
                  <input
                    type="text"
                    value={docketExtra.seizure_location}
                    placeholder="ಘಟನಾ ಸ್ಥಳ / ವಶಕ್ಕೆ ಪಡೆದ ಸ್ಥಳ"
                    onChange={(e) => setDocketExtra(p => ({ ...p, seizure_location: e.target.value }))}
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            )}

            {panchanamaType === 'search_raid_panchanama' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '6px' }}>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಪಿ.ಎಫ್. ಸಂಖ್ಯೆ (PF No.)</label>
                  <input
                    type="text"
                    value={docketExtra.pf_number}
                    placeholder="ಉದಾ: PF No. 18/2026"
                    onChange={(e) => setDocketExtra(p => ({ ...p, pf_number: e.target.value }))}
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಶೋಧನಾ ಸ್ಥಳ / ವಿಳಾಸ (Search Premises)</label>
                  <input
                    type="text"
                    value={docketExtra.search_location}
                    placeholder="ಶೋಧನಾ ಸ್ಥಳದ ವಿಳಾಸ"
                    onChange={(e) => setDocketExtra(p => ({ ...p, search_location: e.target.value }))}
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            )}

            {panchanamaType === 'digital_panchanama' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '6px' }}>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಸ್ವಾಧೀನದಾರರು (Possessor / Accused)</label>
                  <input
                    type="text"
                    value={docketExtra.possessor_name}
                    placeholder="ಸ್ವಾಧೀನದಾರರ / ಆರೋಪಿತರ ಹೆಸರು"
                    onChange={(e) => setDocketExtra(p => ({ ...p, possessor_name: e.target.value }))}
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಪಿ.ಎಫ್. ಸಂಖ್ಯೆ (PF No.)</label>
                  <input
                    type="text"
                    value={docketExtra.pf_number}
                    placeholder="ಉದಾ: PF No. 63/2024"
                    onChange={(e) => setDocketExtra(p => ({ ...p, pf_number: e.target.value }))}
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            )}

            {panchanamaType === 'property_release_panchanama' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '6px' }}>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ನ್ಯಾಯಾಲಯದ ಹೆಸರು (Court Name)</label>
                  <input
                    type="text"
                    value={docketExtra.court_name}
                    placeholder="ನ್ಯಾಯಾಲಯದ ಹೆಸರು"
                    onChange={(e) => setDocketExtra(p => ({ ...p, court_name: e.target.value }))}
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>ಆದೇಶ ಸಂಖ್ಯೆ & ದಿನಾಂಕ (Order No & Date)</label>
                  <input
                    type="text"
                    value={docketExtra.court_order_no}
                    placeholder="ಉದಾ: C.C. No. 1245/2024, ದಿನಾಂಕ: 01-08-2024"
                    onChange={(e) => setDocketExtra(p => ({ ...p, court_order_no: e.target.value }))}
                    style={{ width: '100%', padding: '6px 10px', fontSize: '12.5px', borderRadius: '6px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            )}

          </div>

          {/* Card 2: Panchas Details */}
          <div className={`section-card ${isApproved ? 'disabled-section' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
              <Users size={16} style={{ color: 'var(--color-saffron)' }} />
              <h4 style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
                2. {language === 'kn' ? 'ಹಾಜರಿದ್ದ ಪಂಚರ ವಿವರ' : 'Panch Witnesses'}
              </h4>
            </div>

            {/* Panch 1 */}
            <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', marginBottom: '10px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-navy)', display: 'block', marginBottom: '6px' }}>
                ಪಂಚರು - 1 (Panch 1):
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '8px', marginBottom: '6px' }}>
                <input
                  id="panch-name-0"
                  type="text"
                  value={panchas[0]?.full_name || ''}
                  onChange={(e) => handlePanchChange(0, 'full_name', e.target.value)}
                  placeholder="ಪೂರ್ಣ ಹೆಸರು (Full Name)"
                  style={{ padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
                <input
                  type="text"
                  value={panchas[0]?.age || ''}
                  onChange={(e) => handlePanchChange(0, 'age', e.target.value)}
                  placeholder="ವಯಸ್ಸು (Age)"
                  style={{ padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
                <input
                  type="text"
                  value={panchas[0]?.caste || ''}
                  onChange={(e) => handlePanchChange(0, 'caste', e.target.value)}
                  placeholder="ಜಾತಿ (Caste)"
                  style={{ padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '6px' }}>
                <input
                  type="text"
                  value={panchas[0]?.occupation || ''}
                  onChange={(e) => handlePanchChange(0, 'occupation', e.target.value)}
                  placeholder="ಕಸುಬು / ಉದ್ಯೋಗ (Occupation)"
                  style={{ padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
                <input
                  type="text"
                  value={panchas[0]?.mobile_number || ''}
                  onChange={(e) => handlePanchChange(0, 'mobile_number', e.target.value)}
                  placeholder="ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (Mobile)"
                  style={{ padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>
              <input
                type="text"
                value={panchas[0]?.address || ''}
                onChange={(e) => handlePanchChange(0, 'address', e.target.value)}
                placeholder="ವಾಸಸ್ಥಳ / ವಿಳಾಸ (Residential Address)"
                style={{ width: '100%', padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
              />
            </div>

            {/* Panch 2 */}
            <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--color-navy)', display: 'block', marginBottom: '6px' }}>
                ಪಂಚರು - 2 (Panch 2):
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '8px', marginBottom: '6px' }}>
                <input
                  id="panch-name-1"
                  type="text"
                  value={panchas[1]?.full_name || ''}
                  onChange={(e) => handlePanchChange(1, 'full_name', e.target.value)}
                  placeholder="ಪೂರ್ಣ ಹೆಸರು (Full Name)"
                  style={{ padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
                <input
                  type="text"
                  value={panchas[1]?.age || ''}
                  onChange={(e) => handlePanchChange(1, 'age', e.target.value)}
                  placeholder="ವಯಸ್ಸು (Age)"
                  style={{ padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
                <input
                  type="text"
                  value={panchas[1]?.caste || ''}
                  onChange={(e) => handlePanchChange(1, 'caste', e.target.value)}
                  placeholder="ಜಾತಿ (Caste)"
                  style={{ padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '6px' }}>
                <input
                  type="text"
                  value={panchas[1]?.occupation || ''}
                  onChange={(e) => handlePanchChange(1, 'occupation', e.target.value)}
                  placeholder="ಕಸುಬು / ಉದ್ಯೋಗ (Occupation)"
                  style={{ padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
                <input
                  type="text"
                  value={panchas[1]?.mobile_number || ''}
                  onChange={(e) => handlePanchChange(1, 'mobile_number', e.target.value)}
                  placeholder="ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (Mobile)"
                  style={{ padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                />
              </div>
              <input
                type="text"
                value={panchas[1]?.address || ''}
                onChange={(e) => handlePanchChange(1, 'address', e.target.value)}
                placeholder="ವಾಸಸ್ಥಳ / ವಿಳಾಸ (Residential Address)"
                style={{ width: '100%', padding: '5px 8px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          {/* Card 3: Statutory Invocation & Notice */}
          <div className={`section-card ${isApproved ? 'disabled-section' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText size={16} style={{ color: 'var(--color-saffron)' }} />
                <h4 style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
                  3. {language === 'kn' ? 'ಪ್ರಾರಂಭಿಕ ನಿವೇದನೆ' : 'Statutory Invocation & Notice'}
                </h4>
              </div>
            </div>

            <p style={{ fontSize: '11.5px', color: '#475569', margin: '0 0 8px 0', lineHeight: '1.5' }}>
              <strong>ಗಮನಿಸಿ:</strong> ಪಂಚರ ನೋಟಿಸ್, ತನಿಖಾಧಿಕಾರಿ ಹಾಗೂ ಸಿಬ್ಬಂದಿ ವಿವರ, ಹಾಜರಿದ್ದ ಫಿರ್ಯಾದಿ/ಆರೋಪಿ ಪರಿಚಯ ಹಾಗೂ ಸಮ್ಮತಿ ವಿವರಗಳು.
            </p>

            <textarea
              value={bodyParagraph1}
              onChange={(e) => setBodyParagraph1(e.target.value)}
              rows={8}
              placeholder="ನಾವು ಟೈಪ್ ಮಾಡಿಸಿ ಕೊಡುವ ಪಂಚನಾಮೆ ಏನೆಂದರೆ: ಈ ದಿವಸ ದಿನಾಂಕ..."
              style={{
                width: '100%',
                padding: '10px',
                fontSize: '12.5px',
                lineHeight: '1.7',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
                resize: 'vertical'
              }}
            />
          </div>

          {/* Card 4: Scene Forensics & Boundaries */}
          <div className={`section-card ${isApproved ? 'disabled-section' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MapPin size={16} style={{ color: 'var(--color-saffron)' }} />
                <h4 style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
                  4. {language === 'kn' ? 'ಸ್ಥಳ ಪರಿಶೀಲನೆ, ಭೌತಿಕ ಲಕ್ಷಣಗಳು & ಚತುಸ್ಸೀಮೆಗಳು' : 'Scene Forensics & Boundaries'}
                </h4>
              </div>
            </div>

            <p style={{ fontSize: '11.5px', color: '#475569', margin: '0 0 8px 0', lineHeight: '1.5' }}>
              ಸ್ಥಳದ ಭೌತಿಕ ಲಕ್ಷಣಗಳು, ದಿಕ್ಕುಗಳು ಹಾಗೂ ಚತುಸ್ಸೀಮೆಗಳ ವಿವರಗಳನ್ನು (<code style={{ background: '#f1f5f9', padding: '1px 4px', borderRadius: '3px' }}>• ಪೂರ್ವಕ್ಕೆ: ವಿವರ</code>) ದಾಖಲಿಸಿ.
            </p>

            {/* Quick Bullet Insert Toolbar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '8px' }}>
              {[
                { label: '+ ಪೂರ್ವಕ್ಕೆ', snippet: '\n• ಪೂರ್ವಕ್ಕೆ: ' },
                { label: '+ ಪಶ್ಚಿಮಕ್ಕೆ', snippet: '\n• ಪಶ್ಚಿಮಕ್ಕೆ: ' },
                { label: '+ ಉತ್ತರಕ್ಕೆ', snippet: '\n• ಉತ್ತರಕ್ಕೆ: ' },
                { label: '+ ದಕ್ಷಿಣಕ್ಕೆ', snippet: '\n• ದಕ್ಷಿಣಕ್ಕೆ: ' },
                { label: '+ ಭೌತಿಕ ಲಕ್ಷಣ', snippet: '\n• ರಸ್ತೆ ಹಾಗೂ ಭೌತಿಕ ಲಕ್ಷಣಗಳು: ' },
                { label: '+ ಜಿಪಿಎಸ್', snippet: '\n• ಜಿಪಿಎಸ್ ನಿರ್ದೇಶಾಂಕ: ' },
                { label: '+ ಮುದ್ದೇಮಾಲು (Nil)', snippet: '\n• ಮುದ್ದೇಮಾಲು ಜಪ್ತಿ: ಯಾವುದೇ ವಸ್ತು ಜಪ್ತು ಮಾಡಿರುವುದಿಲ್ಲ (Nil Seizure).' },
                { label: '+ ವಿಧಿವಿಜ್ಞಾನ', snippet: '\n• ವಿಧಿವಿಜ್ಞಾನ ದಾಖಲಾತಿ: BNSS ಕಲಂ 105 ರ ಪ್ರಕಾರ ಘಟನಾ ಸ್ಥಳದ ಛಾಯಾಚಿತ್ರ ಹಾಗೂ ಕಚ್ಚಾ ನಕಾಶೆ ತಯಾರಿಸಲಾಗಿದೆ.' }
              ].map((btn, bIdx) => (
                <button
                  key={bIdx}
                  type="button"
                  onClick={() => setBodyParagraph2(prev => (prev ? prev + btn.snippet : btn.snippet.trim()))}
                  style={{
                    fontSize: '11px',
                    fontWeight: '600',
                    padding: '3px 7px',
                    borderRadius: '4px',
                    border: '1px solid #cbd5e1',
                    background: '#f8fafc',
                    color: '#334155',
                    cursor: 'pointer'
                  }}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <textarea
              value={bodyParagraph2}
              onChange={(e) => setBodyParagraph2(e.target.value)}
              rows={10}
              placeholder="ಸದರಿ ಅಪರಾಧ ಸ್ಥಳ ಇದು ಠಾಣೆ ಹದ್ದಿಯಲ್ಲಿ..."
              style={{
                width: '100%',
                padding: '10px',
                fontSize: '12.5px',
                lineHeight: '1.7',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
                resize: 'vertical'
              }}
            />
          </div>

          {/* Card 5: Concluding Paragraph */}
          <div className={`section-card ${isApproved ? 'disabled-section' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.75rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
              <Shield size={16} style={{ color: 'var(--color-saffron)' }} />
              <h4 style={{ fontSize: '13.5px', fontWeight: '800', color: 'var(--color-navy)', margin: 0 }}>
                5. {language === 'kn' ? 'ಮುಕ್ತಾಯ ಹಾಗೂ ಓದಿ ಹೇಳಿದ ಹೇಳಿಕೆ' : 'Concluding Statement'}
              </h4>
            </div>

            <p style={{ fontSize: '11.5px', color: '#475569', margin: '0 0 8px 0', lineHeight: '1.5' }}>
              ಸ್ಥಳದಲ್ಲೇ ಲ್ಯಾಪ್‌ಟಾಪ್‌ನಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ, ಪ್ರಿಂಟ್ ತೆಗೆದು, ಪಂಚರಿಗೆ ಓದಿ ಹೇಳಿ ಸಹಿ ಪಡೆದ ಶಾಸನಬದ್ಧ ಮುಕ್ತಾಯ ವಾಕ್ಯ.
            </p>

            <textarea
              value={concludingParagraph}
              onChange={(e) => setConcludingParagraph(e.target.value)}
              rows={5}
              style={{
                width: '100%',
                padding: '10px',
                fontSize: '12.5px',
                lineHeight: '1.7',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
                resize: 'vertical'
              }}
            />
          </div>
        </div>


        {/* ══════════════════════════════════════════════════════════════════════
            RIGHT PANEL: AUTHENTIC LIVE A4 DOCUMENT PREVIEW
            ══════════════════════════════════════════════════════════════════════ */}
        <div className="draft-preview-panel">
          
          <div className="paper-document">
            
            {/* 1. Header */}
            <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '15px', fontWeight: '800', letterSpacing: '0.02em', marginBottom: '4px' }}>
                {dynamicHeaderTitle}
              </div>
              <div style={{ fontSize: '15px', fontWeight: '800', textDecoration: 'underline', marginBottom: '4px' }}>
                {currentTypeInfo.kn} ({currentTypeInfo.en})
              </div>
              <div style={{ fontSize: '12px', fontWeight: '600', color: '#475569', marginBottom: '4px' }}>
                ({currentTypeInfo.section})
              </div>
              <div style={{ fontSize: '13.5px', fontWeight: '700' }}>
                {docket.police_station_name}
              </div>
            </div>

            {/* 2. Docket Grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1.1fr 1fr',
              gap: '6px 20px',
              borderTop: '1px solid #000000',
              borderBottom: '1px solid #000000',
              padding: '8px 0',
              marginBottom: '1rem',
              fontSize: '12.5px'
            }}>
              <div>
                <strong>ಗುನ್ನೆ ನಂ. / ವರ್ಷ:</strong> {docket.crime_number} / {docket.crime_year}
              </div>
              <div>
                <strong>ದಿನಾಂಕ:</strong> {docket.inspection_date}
              </div>

              <div>
                <strong>ಕಲಂಗಳು:</strong> {docket.sections_of_law}
              </div>
              <div>
                <strong>ಸಮಯಾವಧಿ:</strong> {docket.start_time && docket.end_time ? `${docket.start_time} ರಿಂದ ${docket.end_time} ವರೆಗೆ` : (docket.start_time ? `${docket.start_time} ಗಂಟೆಗೆ` : (docket.end_time ? `${docket.end_time} ಗಂಟೆಯವರೆಗೆ` : '—'))}
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <strong>ತನಿಖಾಧಿಕಾರಿಗಳು:</strong> {ioName || '—'}, {ioDesignation || '—'}
              </div>

              {panchanamaType === 'spot_panchanama' && (
                <div style={{ gridColumn: 'span 2' }}>
                  <strong>ಫಿರ್ಯಾದಿ / ಸ್ಥಳ ತೋರಿಸಿದವರು:</strong> {docket.complainant_info}
                </div>
              )}

              {panchanamaType === 'seizure_panchanama' && (
                <>
                  <div>
                    <strong>ಪಿ.ಎಫ್. ಸಂಖ್ಯೆ:</strong> {docketExtra.pf_number || '—'}
                  </div>
                  <div>
                    <strong>ವಶಪಡಿಸಿಕೊಂಡ ಸ್ಥಳ:</strong> {docketExtra.seizure_location || '—'}
                  </div>
                </>
              )}

              {panchanamaType === 'search_raid_panchanama' && (
                <>
                  <div>
                    <strong>ಪಿ.ಎಫ್. ಸಂಖ್ಯೆ:</strong> {docketExtra.pf_number || '—'}
                  </div>
                  <div>
                    <strong>ಶೋಧನಾ ಸ್ಥಳ:</strong> {docketExtra.search_location || '—'}
                  </div>
                </>
              )}

              {panchanamaType === 'digital_panchanama' && (
                <>
                  <div>
                    <strong>ಪಿ.ಎಫ್. ಸಂಖ್ಯೆ:</strong> {docketExtra.pf_number || '—'}
                  </div>
                  <div>
                    <strong>ಸ್ವಾಧೀನದಾರರು:</strong> {docketExtra.possessor_name || '—'}
                  </div>
                </>
              )}

              {panchanamaType === 'property_release_panchanama' && (
                <>
                  <div style={{ gridColumn: 'span 2' }}>
                    <strong>ಮಾನ್ಯ ನ್ಯಾಯಾಲಯ:</strong> {docketExtra.court_name || '—'}
                  </div>
                  <div>
                    <strong>ಆದೇಶ ಸಂ. & ದಿನಾಂಕ:</strong> {docketExtra.court_order_no || '—'}
                  </div>
                  <div>
                    <strong>ಸುಪರ್ದಿದಾರರು:</strong> {releaseDetails.claimant_name || docketExtra.claimant_name || '—'}
                  </div>
                </>
              )}
            </div>

            {/* 3. ಹಾಜರಿದ್ದ ಪಂಚರ ವಿವರ */}
            <div style={{ marginBottom: '1rem' }}>
              <div style={{ fontWeight: '800', marginBottom: '4px', textDecoration: 'none' }}>
                ಹಾಜರಿದ್ದ ಪಂಚರ ವಿವರ:
              </div>
              <div style={{ paddingLeft: '4px', lineHeight: '1.7', textAlign: 'justify' }}>
                <div>
                  <strong>1. {panchas[0]?.full_name || '—'}</strong>, ವಯಸ್ಸು: {panchas[0]?.age || '—'} ವರ್ಷ, ಜಾತಿ: {panchas[0]?.caste || '—'}, ಕಸುಬು: {panchas[0]?.occupation || '—'}, ವಾಸ: {panchas[0]?.address || '—'}. ಮೊಬೈಲ್ ಸಂಖ್ಯೆ: {panchas[0]?.mobile_number || '—'}.
                </div>
                <div style={{ marginTop: '6px' }}>
                  <strong>2. {panchas[1]?.full_name || '—'}</strong>, ವಯಸ್ಸು: {panchas[1]?.age || '—'} ವರ್ಷ, ಜಾತಿ: {panchas[1]?.caste || '—'}, ಕಸುಬು: {panchas[1]?.occupation || '—'}, ವಾಸ: {panchas[1]?.address || '—'}. ಮೊಬೈಲ್ ಸಂಖ್ಯೆ: {panchas[1]?.mobile_number || '—'}.
                </div>
              </div>
            </div>

            {/* 4. First Body Paragraph (Scribe Invocation & Notice) - Pure Prose Without Headers */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ whiteSpace: 'pre-wrap', textAlign: 'justify', lineHeight: '1.8', color: '#1e293b' }}>
                {cleanHeader(bodyParagraph1)}
              </div>
            </div>

            {/* 5. Second Body Paragraph (Scene Forensics & Boundaries) - Pure Prose with Bold Bullets */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ textAlign: 'justify', lineHeight: '1.75' }}>
                {renderFormattedBodyParagraph2(cleanHeader(bodyParagraph2))}
              </div>
            </div>

            {/* 6. Concluding Paragraph (Concluding Attestation) - Pure Prose Without Headers */}
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ textAlign: 'justify', lineHeight: '1.8', color: '#1e293b' }}>
                {cleanHeader(concludingParagraph)}
              </div>
            </div>

            {/* Signatures Dual Block */}
            <div style={{ borderTop: '2px dashed #cbd5e1', paddingTop: '1.25rem', marginTop: '1.25rem' }}>
              <div style={{ textAlign: 'center', fontWeight: '800', marginBottom: '1.25rem', textDecoration: 'underline' }}>
                ಓದಿ ಹೇಳಿ ಒಪ್ಪಿಕೊಂಡಿರುತ್ತೇವೆ
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '1rem' }}>
                <div>
                  <div style={{ fontWeight: '800', marginBottom: '16px' }}>
                    ಪಂಚಾಯತಿದಾರರ ಸಹಿಗಳು:
                  </div>
                  <div
                    style={{ marginBottom: '22px', cursor: 'pointer' }}
                    title="ಕ್ಲಿಕ್ ಮಾಡಿ ಎಡಭಾಗದಲ್ಲಿ ಪಂಚ 1 ಹೆಸರು ತಿದ್ದುಪಡಿ ಮಾಡಿ (Click to Edit Panch 1)"
                    onClick={() => {
                      const el = document.getElementById('panch-name-0');
                      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); }
                    }}
                  >
                    1) _______________________ ({panchas[0]?.full_name || 'ಪಂಚ 1'})
                  </div>
                  <div
                    style={{ cursor: 'pointer' }}
                    title="ಕ್ಲಿಕ್ ಮಾಡಿ ಎಡಭಾಗದಲ್ಲಿ ಪಂಚ 2 ಹೆಸರು ತಿದ್ದುಪಡಿ ಮಾಡಿ (Click to Edit Panch 2)"
                    onClick={() => {
                      const el = document.getElementById('panch-name-1');
                      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); }
                    }}
                  >
                    2) _______________________ ({panchas[1]?.full_name || 'ಪಂಚ 2'})
                  </div>
                </div>

                <div
                  style={{ textAlign: 'right', cursor: 'pointer' }}
                  title="ಕ್ಲಿಕ್ ಮಾಡಿ ಎಡಭಾಗದಲ್ಲಿ ತನಿಖಾಧಿಕಾರಿ ವಿವರ ತಿದ್ದುಪಡಿ ಮಾಡಿ (Click to Edit IO Name)"
                  onClick={() => {
                    const el = document.getElementById('io-name-input');
                    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); }
                  }}
                >
                  <div style={{ fontWeight: '800', marginBottom: '8px' }}>
                    ನನ್ನ ಸಮಕ್ಷಮ:
                  </div>
                  <div style={{ height: '24px' }}></div>
                  <div style={{ fontWeight: '700' }}>
                    ತನಿಖಾಧಿಕಾರಿಗಳ ಸಹಿ
                  </div>
                  <div style={{ fontSize: '12.5px', color: '#0f172a', fontWeight: '600' }}>
                    ({ioName || 'ತನಿಖಾಧಿಕಾರಿ'}{ioDesignation ? `, ${ioDesignation}` : ''})
                  </div>
                  <div style={{ fontSize: '12px', color: '#334155' }}>
                    {docket.police_station_name}
                  </div>
                </div>
              </div>

              <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '11px', color: '#64748b' }}>
                ಅಧಿಕೃತ ಕರ್ನಾಟಕ ಪೊಲೀಸ್ ಪಂಚನಾಮೆ ದಸ್ತಾವೇಜು
              </div>

            </div>

          </div>

        </div>

      </div>

      {/* ── Bottom Action Dock ──────────────────────── */}
      <div className="action-bar mobile-action-dock" style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        marginTop: '1rem'
      }}>
        <button type="button" onClick={onBack} className="btn btn-outline">
          <ArrowLeft size={16} />
          <span>{language === 'kn' ? 'ಹಿಂದಕ್ಕೆ' : 'Back'}</span>
        </button>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          
          {/* Supplementary Audio button */}
          <button
            type="button"
            className="btn btn-outline"
            style={{
              borderColor: 'var(--color-saffron)',
              color: 'var(--color-navy)',
              backgroundColor: '#fffbeb',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontWeight: '700',
              borderRadius: '8px'
            }}
          >
            <Mic size={16} style={{ color: 'var(--color-saffron)' }} />
            <span>{language === 'kn' ? '+ ಹೆಚ್ಚುವರಿ ಧ್ವನಿ ಹೇಳಿಕೆ' : '+ Add Supplementary Audio'}</span>
          </button>

          {isApproved ? (
            <>
              {/* Approved Badge */}
              <div
                className="btn"
                style={{
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontWeight: '700',
                  cursor: 'default'
                }}
              >
                <CheckCircle size={16} />
                <span>{language === 'kn' ? '✓ ಪಂಚನಾಮೆ ಅನುಮೋದಿಸಲಾಗಿದೆ' : '✓ Panchanama Approved'}</span>
              </div>

              {/* Edit Again Button */}
              <button
                type="button"
                onClick={handleEditAgain}
                className="btn btn-outline"
                style={{
                  borderColor: 'var(--color-saffron)',
                  color: 'var(--color-navy)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontWeight: '600'
                }}
              >
                <Edit3 size={15} style={{ color: 'var(--color-saffron)' }} />
                <span>{language === 'kn' ? 'ತಿದ್ದುಪಡಿ ಮಾಡಿ' : 'Edit Panchanama'}</span>
              </button>
            </>
          ) : (
            /* Approve Panchanama Button */
            <button
              type="button"
              onClick={handleApprove}
              className="btn btn-primary"
              style={{
                backgroundColor: 'var(--color-saffron)',
                color: 'var(--color-navy)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontWeight: '700'
              }}
            >
              <CheckCircle size={16} />
              <span>{language === 'kn' ? 'ಪಂಚನಾಮೆ ಅನುಮೋದಿಸಿ' : 'Approve Panchanama'}</span>
            </button>
          )}

          {/* Next Button */}
          <button
            type="button"
            onClick={onNext}
            className="btn btn-secondary"
            disabled={!isApproved}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              backgroundColor: isApproved ? 'var(--color-navy)' : '#94a3b8',
              cursor: isApproved ? 'pointer' : 'not-allowed',
              opacity: isApproved ? 1 : 0.6
            }}
          >
            <span>{language === 'kn' ? 'ಮುಂದೆ: ಪಂಚರ ಶಾಸನಬದ್ಧ ದಾಖಲೆಗಳು' : 'Next: Panch Statutory Documents'}</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

    </div>
  );
};
