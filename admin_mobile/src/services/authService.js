import apiClient from './api';
import AsyncStorage from '@react-native-async-storage/async-storage';

const USER_STORAGE_KEY = '@admin_user';

export const authService = {
  async login(emailOrMobile, password) {
    const response = await apiClient.post('/api/auth/login', {
      email: emailOrMobile.trim(),
      password,
    });
    const { user } = response.data;

    const allowedRoles = ['admin', 'hr', 'wfh_hr', 'agent', 'branch_manager', 'team_leader', 'hr_manager', 'client', 'it_team'];
    if (!user || !allowedRoles.includes(user.role)) {
      throw new Error('Access denied. Only authorized staff can access this portal.');
    }

    await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    return user;
  },

  async getCurrentUser() {
    try {
      const userStr = await AsyncStorage.getItem(USER_STORAGE_KEY);
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },

  async logout() {
    try {
      await AsyncStorage.removeItem(USER_STORAGE_KEY);
    } catch (e) {
      console.error('Error removing user session:', e);
    }
  },
};

export default authService;
