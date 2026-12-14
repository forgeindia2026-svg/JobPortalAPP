import apiClient from './api';

export const reportService = {
  async getKpis() {
    return this.getDashboardReports();
  },
  async getDashboardReports() {
    const response = await apiClient.get('/api/reports/dashboard');
    return response.data;
  },
};

export default reportService;
