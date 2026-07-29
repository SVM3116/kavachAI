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
    if (!authLoading) {
      fetchCases();
    }
  }, [authLoading, user]);

  const addCase = async (caseData, audioFile = null) => {
    try {
      let response;
      const hasEvidence = caseData?.evidenceFiles && Array.isArray(caseData.evidenceFiles) && caseData.evidenceFiles.length > 0;
      const authHeaders = getAuthHeaders();

      // Only upload raw audioFile if we don't already have a valid cleanedAudioPath on server
      let shouldUploadAudioFile = audioFile && !caseData?.cleanedAudioPath;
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
        caseData.evidenceFiles.forEach(ef => {
          if (ef instanceof File || ef instanceof Blob) {
            formData.append("evidenceFiles", ef, ef.name || "evidence_file");
          }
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
        setCases(prev => [savedCase, ...prev.filter(c => c.caseRefNo !== savedCase.caseRefNo)]);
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
      const response = await axios.post(`${API_BASE_URL}/api/cases/draft`, draftData, {
        headers: getAuthHeaders()
      });
      if (response.data && response.data.status === "success") {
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

  return (
    <ComplaintContext.Provider value={{ cases, loading, addCase, saveDraft, getFilteredCases, deleteCase, updateCase, fetchCases }}>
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
