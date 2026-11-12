import apiClient from './api';

export const applicationService = {
  async getApplications() {
    const response = await apiClient.get('/api/applications');
    const data = Array.isArray(response.data) ? response.data : [];
    return data.sort((a, b) => new Date(b.appliedAt || 0) - new Date(a.appliedAt || 0));
  },

  async getAllApplications(params = {}) {
    const response = await apiClient.get('/api/applications', { params });
    const data = Array.isArray(response.data) ? response.data : (response.data?.applications || []);
    return data.sort((a, b) => new Date(b.appliedAt || 0) - new Date(a.appliedAt || 0));
  },

  async updateApplicationStatus(id, statusOrPayload, adminNotes = '', paymentId = null, extraData = {}) {
    let payload;
    if (typeof statusOrPayload === 'object' && statusOrPayload !== null) {
      payload = { ...statusOrPayload, ...(extraData || {}) };
    } else {
      payload = { status: statusOrPayload, ...(extraData || {}) };
    }
    if (adminNotes !== undefined && adminNotes !== null && adminNotes !== '') payload.adminNotes = adminNotes;
    if (paymentId) payload.paymentId = paymentId;
    const response = await apiClient.put('/api/applications/' + id + '/status', payload);
    return response.data;
  },

  async updateReference(id, referredBy) {
    const response = await apiClient.put('/api/applications/' + id + '/reference', {
      referredBy: referredBy || null,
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

  async createApplication(applicationData) {
    const response = await apiClient.post('/api/applications', applicationData);
    return response.data;
  },
};

export default applicationService;
