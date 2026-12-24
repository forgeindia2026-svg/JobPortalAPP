import api from './api';
import { API_CONFIG } from '../constants/config';
import { getReferralCode } from './referralService';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const submitApplication = async (jobId, applicationData) => {
  try {
    // Preserve and attach HR referral ID
    let referredBy = applicationData?.referredBy;
    if (!referredBy) {
      referredBy = await getReferralCode();
    }

    const payload = {
      jobId,
      ...applicationData,
      referredBy: referredBy || null,
    };
    const response = await api.post(API_CONFIG.ENDPOINTS.APPLY, payload);

    // Save mobile number and name to AsyncStorage so candidate doesn't need to log in
    try {
      const mob = applicationData?.phone || applicationData?.candidateMobile || applicationData?.candidateDetails?.mobile;
      if (mob) {
        await AsyncStorage.setItem('candidate_mobile', String(mob).replace(/\D/g, ''));
      }
      const name = applicationData?.fullName || applicationData?.candidateName || applicationData?.candidateDetails?.name;
      if (name) {
        await AsyncStorage.setItem('candidate_name', String(name).trim());
      }
    } catch (e) {
      // Ignore async storage error
    }

    return {
      success: true,
      data: response.data,
    };
  } catch (error) {
    const errorMsg = error.response?.data?.error || 'Failed to submit application.';
    return {
      success: false,
      error: errorMsg,
    };
  }
};

export const fetchCandidateApplications = async (identifier) => {
  try {
    if (!identifier) return [];
    const cleanNum = String(identifier).replace(/\D/g, '').slice(-10);
    if (cleanNum.length >= 10) {
      const response = await api.get(`${API_CONFIG.ENDPOINTS.APPLICATIONS}/track?mobile=${cleanNum}`);
      return Array.isArray(response.data?.applications) ? response.data.applications : [];
    }
    const response = await api.get(`${API_CONFIG.ENDPOINTS.APPLICATIONS}?candidateId=${identifier}`);
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    console.error('Error fetching candidate applications:', error);
    return [];
  }
};

export const sendCallRequest = async (applicationId, note = 'Requested a callback from Candidate Mobile App') => {
  try {
    if (!applicationId) {
      return { success: false, error: 'Missing application reference' };
    }
    const response = await api.post(
      `${API_CONFIG.ENDPOINTS.APPLICATIONS}/${encodeURIComponent(applicationId)}/call-request`,
      { note }
    );
    return {
      success: true,
      alreadyPending: Boolean(response.data?.alreadyPending),
      message: response.data?.message || 'Call Request sent! Your HR has been notified.',
      callRequest: response.data?.callRequest || null,
    };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data?.error || 'Unable to send call request right now.',
    };
  }
};

export const fetchCandidateInterviews = async (candidateId) => {
  try {
    const response = await api.get(`${API_CONFIG.ENDPOINTS.INTERVIEWS}?candidateId=${candidateId}`);
    return Array.isArray(response.data) ? response.data : [];
  } catch (error) {
    console.error('Error fetching candidate interviews:', error);
    return [];
  }
};
