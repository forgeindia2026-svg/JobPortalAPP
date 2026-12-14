import apiClient from './api';

let cachedHrs = null;
let cachedHrsTime = 0;
const CACHE_TTL_MS = 30000; // 30 seconds

export const hrService = {
  clearCache() {
    cachedHrs = null;
    cachedHrsTime = 0;
  },

  async getHrs(force = false) {
    if (!force && cachedHrs && (Date.now() - cachedHrsTime < CACHE_TTL_MS)) {
      return [...cachedHrs];
    }
    try {
      const response = await apiClient.get('/api/users/hr');
      cachedHrs = Array.isArray(response.data) ? response.data : [];
      cachedHrsTime = Date.now();
      return [...cachedHrs];
    } catch (e) {
      console.warn('Error fetching HR users:', e.message);
      return [];
    }
  },

  async createHr(hrData) {
    cachedHrs = null;
    const response = await apiClient.post('/api/users/hr', hrData);
    return response.data;
  },

  async updateHr(id, hrData) {
    cachedHrs = null;
    const response = await apiClient.put(`/api/users/hr/${id}`, hrData);
    return response.data;
  },

  async toggleFollowUpHr(id, isFollowUpHr) {
    cachedHrs = null;
    const response = await apiClient.post(`/api/follow-ups/toggle-hr/${id}`, { isFollowUpHr });
    return response.data;
  },

  async deleteHr(id) {
    cachedHrs = null;
    const response = await apiClient.delete(`/api/users/hr/${id}`);
    return response.data;
  },

  async getHrDashboard(referralCode) {
    try {
      const response = await apiClient.get(`/api/users/hr/${referralCode}/dashboard`);
      return response.data;
    } catch (e) {
      console.warn('Error fetching HR dashboard:', e.message);
      return null;
    }
  },
};

export default hrService;
