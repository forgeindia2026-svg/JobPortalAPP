import apiClient from './api';

export const offerTargetService = {
  getProgram: async (hrId = '') => {
    const url = hrId
      ? '/api/offer-targets/program?hrId=' + encodeURIComponent(hrId)
      : '/api/offer-targets/program';
    const response = await apiClient.get(url);
    return response.data;
  },

  saveProgram: async (programData) => {
    const response = await apiClient.post('/api/offer-targets/program', {
      program: programData,
    });
    return response.data;
  },

  updateBankTarget: async (targetData) => {
    const response = await apiClient.post('/api/offer-targets/bank-target', targetData);
    return response.data;
  },

  savePaidComboSets: async (comboSets) => {
    const response = await apiClient.post('/api/offer-targets/paid-combo-sets', {
      paidComboSets: comboSets,
    });
    return response.data;
  },
};

export default offerTargetService;
