import apiClient from './api';

const bankProofService = {
  submitProof: async (data) => {
    const res = await apiClient.post('/api/bank-proofs/submit', data);
    return res.data;
  },
  getHrProofs: async (hrId) => {
    const res = await apiClient.get(`/api/bank-proofs/hr/${hrId}`);
    return res.data;
  },
  getAdminProofs: async (params = {}) => {
    const res = await apiClient.get('/api/bank-proofs/admin/all', { params });
    return res.data;
  },
  verifyProof: async (id, status, adminNote = '', verifiedBy = 'Admin', verifiedByName = '', verifiedByRole = 'admin', verifiedBranch = '') => {
    const res = await apiClient.put(`/api/bank-proofs/verify/${id}`, {
      status,
      adminNote,
      verifiedBy,
      verifiedByName: verifiedByName || verifiedBy,
      verifiedByRole,
      verifiedBranch
    });
    return res.data;
  },
  deleteProof: async (id) => {
    const res = await apiClient.delete(`/api/bank-proofs/${id}`);
    return res.data;
  }
};

export default bankProofService;
