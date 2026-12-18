import apiClient from './api';
import AsyncStorage from '@react-native-async-storage/async-storage';

let memoryCache = null;
let cacheTime = 0;
const CACHE_TTL_MS = 30000; // 30 seconds instant memory cache

export const applicationService = {
  clearCache() {
    memoryCache = null;
    cacheTime = 0;
  },

  async getApplications(force = false) {
    if (!force && memoryCache && (Date.now() - cacheTime < CACHE_TTL_MS)) {
      return [...memoryCache];
    }
    const response = await apiClient.get('/api/applications');
    const data = Array.isArray(response.data) ? response.data : [];
    memoryCache = data.sort((a, b) => new Date(b.appliedAt || 0) - new Date(a.appliedAt || 0));
    cacheTime = Date.now();
    return [...memoryCache];
  },

  async getAllApplications(params = {}, force = false) {
    // Never truncate full application fetches to 500/100; strip legacy limit params so mobile always matches Web totals
    const cleanParams = { ...(params || {}) };
    if (cleanParams.limit === 500 || cleanParams.limit === 100 || cleanParams.limit === '500' || cleanParams.limit === '100') {
      delete cleanParams.limit;
    }
    const isDefaultQuery = Object.keys(cleanParams).length === 0;
    if (!force && isDefaultQuery && memoryCache && (Date.now() - cacheTime < CACHE_TTL_MS)) {
      return [...memoryCache];
    }
    const response = await apiClient.get('/api/applications', isDefaultQuery ? undefined : { params: cleanParams });
    const data = Array.isArray(response.data) ? response.data : (response.data?.applications || []);
    const sorted = data.sort((a, b) => new Date(b.appliedAt || 0) - new Date(a.appliedAt || 0));
    if (isDefaultQuery) {
      memoryCache = sorted;
      cacheTime = Date.now();
    }
    return sorted;
  },

  async updateApplicationStatus(id, statusOrPayload, adminNotes = '', paymentId = null, extraData = {}) {
    memoryCache = null;
    let payload;
    if (typeof statusOrPayload === 'object' && statusOrPayload !== null) {
      payload = { ...statusOrPayload, ...(extraData || {}) };
    } else {
      payload = { status: statusOrPayload, ...(extraData || {}) };
    }
    if (adminNotes !== undefined && adminNotes !== null && adminNotes !== '') payload.adminNotes = adminNotes;
    if (paymentId) payload.paymentId = paymentId;
    if (!payload.updatedBy || !payload.updatedByRole) {
      try {
        const userStr = await AsyncStorage.getItem('@admin_user');
        const loggedUser = userStr ? JSON.parse(userStr) : null;
        if (loggedUser) {
          if (!payload.updatedBy) payload.updatedBy = loggedUser.id || loggedUser._id || '';
          if (!payload.updatedByRole) payload.updatedByRole = loggedUser.role || '';
          if (!payload.updatedByName) payload.updatedByName = loggedUser.name || '';
        }
      } catch {}
    }
    const response = await apiClient.put('/api/applications/' + id + '/status', payload);
    return response.data;
  },

  async updateReference(id, referredBy) {
    memoryCache = null;
    const response = await apiClient.put('/api/applications/' + id + '/reference', {
      referredBy: referredBy || null,
    });
    return response.data;
  },

  async updateAppliedJob(id, { jobId, jobTitle, companyId, companyName, categoryId }) {
    memoryCache = null;
    const response = await apiClient.put('/api/applications/' + id + '/job', {
      jobId,
      jobTitle,
      companyId: companyId || '',
      companyName: companyName || '',
      categoryId: categoryId || '',
    });
    return response.data;
  },

  async deleteApplication(id) {
    const response = await apiClient.delete('/api/applications/' + id);
    return response.data;
  },

  async approvePayment(id, customPaymentId = null) {
    const paymentId = customPaymentId || ('MANUAL_PAYMENT_' + Date.now());
    const response = await apiClient.put('/api/applications/' + id + '/status', {
      status: 'Applied',
      paymentId,
    });
    return response.data;
  },

  async syncRazorpayPayments() {
    try {
      const response = await apiClient.post('/api/payment/sync-pending');
      return response.data;
    } catch (err) {
      console.warn('Error syncing Razorpay payments:', err.message);
      return { success: false, error: err.message };
    }
  },

  async createApplication(applicationData) {
    const response = await apiClient.post('/api/applications', applicationData);
    return response.data;
  },
};

export default applicationService;
