import React, { createContext, useState, useContext, useEffect } from 'react';
import { useAuth } from './AuthContext';
import axios from 'axios';
import { API_BASE_URL } from '../config';

export const ComplaintContext = createContext(null);

export const ComplaintProvider = ({ children }) => {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(false);
  const { user, loading: authLoading } = useAuth();

  const getAuthHeaders = () => {
    const token = localStorage.getItem('kavach_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchCases = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/api/cases`, {
        headers: getAuthHeaders()
      });
      if (response.data && response.data.status === "success") {
        setCases(response.data.cases);
      } else {
        setCases([]);
      }
    } catch (e) {
      console.error("Failed to fetch complaints from backend:", e);
      setCases([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user) {
      fetchCases();
    } else if (!authLoading && !user) {
      setCases([]);
    }
  }, [authLoading, user]);

  const extractRawFiles = (data) => {
    const rawList = [];
    const seen = new Set();
    const candidates = [
      ...(Array.isArray(data?.evidenceFiles) ? data.evidenceFiles : []),
      ...(Array.isArray(data?.uploadedFiles) ? data.uploadedFiles : []),
      ...(Array.isArray(data?.files) ? data.files : [])
    ];

    candidates.forEach(item => {
      let fileCandidate = null;
      if (item instanceof File || item instanceof Blob) {
        fileCandidate = item;
      } else if (item && typeof item === 'object') {
        if (item.fileObj instanceof File || item.fileObj instanceof Blob) {
          fileCandidate = item.fileObj;
        } else if (item.file instanceof File || item.file instanceof Blob) {
          fileCandidate = item.file;
        }
      }

      if (fileCandidate && !seen.has(fileCandidate)) {
        seen.add(fileCandidate);
        rawList.push(fileCandidate);
      }
    });
    return rawList;
  };

  const addCase = async (caseData, audioFile = null) => {
    try {
      let response;
      const fileList = extractRawFiles(caseData);
      const hasEvidence = fileList.length > 0;
      const authHeaders = getAuthHeaders();

      // Sanitize cleanedAudioPath — strip temporary client blob: URLs
      if (caseData && caseData.cleanedAudioPath && caseData.cleanedAudioPath.startsWith('blob:')) {
        caseData.cleanedAudioPath = null;
      }

      // Upload raw audioFile if we don't already have a valid server cleanedAudioPath
      const hasValidServerAudio = caseData?.cleanedAudioPath && !caseData.cleanedAudioPath.startsWith('blob:');
      let shouldUploadAudioFile = audioFile && !hasValidServerAudio;
      let appendedAudio = false;
      const formData = new FormData();

      if (shouldUploadAudioFile) {
        if (audioFile instanceof Blob || audioFile instanceof File) {
          formData.append("audioFile", audioFile, audioFile.name || "recorded_audio.wav");
          appendedAudio = true;
        } else if (typeof audioFile === 'string' && audioFile.startsWith('blob:')) {
          try {
            const fetchRes = await fetch(audioFile);
            if (fetchRes.ok) {
              const blob = await fetchRes.blob();
              if (blob && blob.size > 0) {
                formData.append("audioFile", blob, "recorded_audio.wav");
                appendedAudio = true;
              }
            }
          } catch (fetchErr) {
            console.warn("Mobile blob fetch skipped, relying on server audio path:", fetchErr);
          }
        }
      }

      if (hasEvidence) {
        fileList.forEach(ef => {
          formData.append("evidenceFiles", ef, ef.name || "evidence_file");
        });
      }

      if (appendedAudio || hasEvidence) {
        formData.append("caseData", JSON.stringify(caseData));
        response = await axios.post(`${API_BASE_URL}/api/cases`, formData, {
          headers: {
            ...authHeaders,
            'Content-Type': 'multipart/form-data'
          }
        });
      } else {
        response = await axios.post(`${API_BASE_URL}/api/cases`, caseData, {
          headers: authHeaders
        });
      }

      if (response.data && response.data.status === "success") {
        const savedCase = response.data.case;
        const oldDraftRef = caseData?.caseRefNo || caseData?.complaintReferenceNumber || caseData?.draftRef;
        setCases(prev => [
          savedCase,
          ...prev.filter(c => 
            c.caseRefNo !== savedCase.caseRefNo && 
            c.complaintReferenceNumber !== savedCase.caseRefNo &&
            (!oldDraftRef || (
              c.caseRefNo !== oldDraftRef && 
              c.complaintReferenceNumber !== oldDraftRef &&
              !String(c.caseRefNo || '').startsWith(oldDraftRef) &&
              !String(c.complaintReferenceNumber || '').startsWith(oldDraftRef)
            ))
          )
        ]);
        fetchCases();
        return savedCase;
      }
    } catch (e) {
      console.error("Failed to save complaint to backend:", e);
      throw e;
    }
  };

  const saveDraft = async (draftData) => {
    try {
      const fileList = extractRawFiles(draftData);
      const hasEvidence = fileList.length > 0;
      const authHeaders = getAuthHeaders();

      let response;
      if (hasEvidence) {
        const formData = new FormData();
        fileList.forEach(ef => {
          formData.append("evidenceFiles", ef, ef.name || "evidence_file");
        });
        formData.append("draftData", JSON.stringify(draftData));
        response = await axios.post(`${API_BASE_URL}/api/cases/draft`, formData, {
          headers: {
            ...authHeaders,
            'Content-Type': 'multipart/form-data'
          }
        });
      } else {
        response = await axios.post(`${API_BASE_URL}/api/cases/draft`, draftData, {
          headers: authHeaders
        });
      }

      if (response.data && response.data.status === "success") {
        const savedObj = response.data.case || response.data;
        if (savedObj && (savedObj.caseRefNo || savedObj.complaintReferenceNumber)) {
          const refKey = savedObj.caseRefNo || savedObj.complaintReferenceNumber;
          setCases(prev => [
            { ...savedObj, caseRefNo: refKey },
            ...prev.filter(c => c.caseRefNo !== refKey && c.complaintReferenceNumber !== refKey)
          ]);
        }
        fetchCases();
        return response.data;
      }
    } catch (e) {
      console.error("Failed to save draft to backend:", e);
      throw e;
    }
  };

  const deleteCase = async (caseRefNo) => {
    try {
      const response = await axios.delete(`${API_BASE_URL}/api/cases/${encodeURIComponent(caseRefNo)}`, {
        headers: getAuthHeaders()
      });
      if (response.data && response.data.status === "success") {
        setCases(prev => prev.filter(c => c.caseRefNo !== caseRefNo));
        return true;
      }
    } catch (e) {
      console.error("Failed to delete complaint from backend:", e);
      throw e;
    }
  };

  const getFilteredCases = (user) => {
    if (!user) return [];
    if (user.role === 'developer') return cases;
    return cases.filter(c => !c.stationCode || c.stationCode === user.stationCode);
  };

  const updateCase = async (caseRefNo, caseData) => {
    try {
      const response = await axios.put(`${API_BASE_URL}/api/cases/${encodeURIComponent(caseRefNo)}`, caseData, {
        headers: getAuthHeaders()
      });
      if (response.data && response.data.status === "success") {
        const savedCase = response.data.case;
        setCases(prev => prev.map(c => c.caseRefNo === caseRefNo ? savedCase : c));
        return savedCase;
      }
    } catch (e) {
      console.error("Failed to update complaint at backend:", e);
      throw e;
    }
  };

  const getCaseByRef = async (caseRefNo) => {
    if (!caseRefNo) return null;
    const decoded = decodeURIComponent(caseRefNo);
    const existing = cases.find(c => c.caseRefNo === decoded || c.caseRefNo === caseRefNo);
    if (existing) return existing;
    try {
      const response = await axios.get(`${API_BASE_URL}/api/cases/${encodeURIComponent(decoded)}`, {
        headers: getAuthHeaders()
      });
      if (response.data) {
        const found = response.data.case || response.data;
        if (found && found.caseRefNo) {
          setCases(prev => [found, ...prev.filter(c => c.caseRefNo !== found.caseRefNo)]);
        }
        return found;
      }
    } catch (e) {
      console.error("Failed to fetch case by ref:", e);
    }
    return null;
  };

  return (
    <ComplaintContext.Provider value={{ cases, loading, addCase, saveDraft, getFilteredCases, deleteCase, updateCase, fetchCases, getCaseByRef }}>
      {children}
    </ComplaintContext.Provider>
  );
};

export const useComplaints = () => {
  const context = useContext(ComplaintContext);
  if (!context) {
    throw new Error('useComplaints must be used within a ComplaintProvider');
  }
  return context;
};

// Aliases for backward compatibility
export const CaseContext = ComplaintContext;
export const CaseProvider = ComplaintProvider;
export const useCases = useComplaints;

export default ComplaintContext;
