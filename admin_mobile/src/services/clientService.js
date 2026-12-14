import apiClient from './api';

export const clientService = {
  async getClients() {
    try {
      const response = await apiClient.get('/api/users/clients');
      return Array.isArray(response.data) ? response.data : [];
    } catch (err) {
      console.warn('Error fetching clients:', err);
      return [];
    }
  },

  async createClient(clientData) {
    const response = await apiClient.post('/api/users/client', clientData);
    return response.data;
  },

  async updateClient(id, clientData) {
    const response = await apiClient.put(`/api/users/client/${id}`, clientData);
    return response.data;
  },

  async updateClientBanks(id, { allowedBanks, allowedJobs }) {
    const response = await apiClient.put(`/api/users/client/${id}/banks`, {
      allowedBanks: allowedBanks || [],
      allowedJobs: allowedJobs || [],
    });
    return response.data;
  },

  async deleteClient(id) {
    const response = await apiClient.delete(`/api/users/client/${id}`);
    return response.data;
  },
};

export default clientService;
