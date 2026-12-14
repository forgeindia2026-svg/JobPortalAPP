import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Alert,
} from 'react-native';
import apiClient from '../../services/api';

const DEFAULT_BRANCHES = ['Krishnagiri', 'Bengaluru', 'Chennai', 'Hosur', 'Salem', 'Other'];

const isClosedStatus = (s) => {
  const st = String(s || '').toLowerCase().trim();
  return ['selected', 'closed', 'joined', 'joined manipal', 'hired', 'converted'].includes(st);
};

export default function AdminWfhScreen({ onClose, currentUser }) {
  const [wfhHrs, setWfhHrs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('all');

  // Create / Edit Modal
  const [modalVisible, setModalVisible] = useState(false);
  const [editingHr, setEditingHr] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [branch, setBranch] = useState(currentUser?.branch || 'Krishnagiri');
  const [customBranch, setCustomBranch] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [hrsRes, appsRes] = await Promise.all([
        apiClient.get('/api/users/hr?role=wfh_hr'),
        apiClient.get('/api/applications'),
      ]);
      setWfhHrs(Array.isArray(hrsRes.data) ? hrsRes.data : []);
      setApplications(Array.isArray(appsRes.data) ? appsRes.data : []);
    } catch (err) {
      Alert.alert('Error', 'Failed to load Work From HRs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, [fetchData]);

  const statsMap = useMemo(() => {
    const map = {};
    applications.forEach((app) => {
      if (app.status === 'Payment Pending') return;
      const code = String(app.referredBy || '').toLowerCase().trim();
      if (!code) return;
      if (!map[code]) map[code] = { applied: 0, closed: 0, incentive: 0 };
      map[code].applied += 1;
      if (isClosedStatus(app.status)) map[code].closed += 1;
      map[code].incentive += Number(app.incentiveAmount || 0);
    });
    return map;
  }, [applications]);

  const availableBranches = useMemo(() => {
    const set = new Set(['Krishnagiri', 'Bengaluru']);
    wfhHrs.forEach((h) => {
      if (h.branch && h.branch.trim()) set.add(h.branch.trim());
    });
    return Array.from(set);
  }, [wfhHrs]);

  const filteredHrs = useMemo(() => {
    const q = search.toLowerCase().trim();
    return wfhHrs.filter((h) => {
      const matchesBranch =
        branchFilter === 'all' ||
        String(h.branch || '').toLowerCase().trim() === branchFilter.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (h.name || '').toLowerCase().includes(q) ||
        (h.email || '').toLowerCase().includes(q) ||
        (h.mobile || '').includes(q) ||
        (h.referralCode || '').toLowerCase().includes(q) ||
        (h.branch || '').toLowerCase().includes(q);
      return matchesBranch && matchesSearch;
    });
  }, [wfhHrs, search, branchFilter]);

  const openCreateModal = () => {
    setEditingHr(null);
    setName('');
    setEmail('');
    setMobile('');
    setPassword('');
    setBranch(currentUser?.branch || 'Krishnagiri');
    setCustomBranch('');
    setModalVisible(true);
  };

  const openEditModal = (hr) => {
    setEditingHr(hr);
    setName(hr.name || '');
    setEmail(hr.email || '');
    setMobile(hr.mobile || '');
    setPassword('');
    const br = hr.branch || 'Krishnagiri';
    if (DEFAULT_BRANCHES.includes(br)) {
      setBranch(br);
      setCustomBranch('');
    } else {
      setBranch('Other');
      setCustomBranch(br);
    }
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!name.trim() || !email.trim() || (!editingHr && !password.trim())) {
      Alert.alert('Required', 'Please fill Name, Email, and Password');
      return;
    }
    const finalBranch = branch === 'Other' ? (customBranch.trim() || 'Other') : branch;
    setSaving(true);
    try {
      if (editingHr) {
        await apiClient.put(`/api/users/hr/${editingHr.id}`, {
          name: name.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          branch: finalBranch,
          ...(password.trim() ? { password: password.trim() } : {}),
        });
        Alert.alert('Updated', `WFH HR "${name.trim()}" updated!`);
      } else {
        const res = await apiClient.post('/api/users/hr', {
          name: name.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          password: password.trim(),
          branch: finalBranch,
          role: 'wfh_hr',
          branchManagerId: currentUser?.role === 'branch_manager' ? currentUser.id : undefined,
          teamLeaderId: currentUser?.role === 'team_leader' ? currentUser.id : undefined,
        });
        Alert.alert(
          '✅ WFH HR Created',
          `${res.data.name} (${finalBranch})\nReferral Code: ${res.data.referralCode}`
        );
      }
      setModalVisible(false);
      fetchData();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to save WFH HR');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (hr) => {
    Alert.alert('Remove WFH HR', `Are you sure you want to remove "${hr.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/api/users/hr/${hr.id}`);
            fetchData();
          } catch (err) {
            Alert.alert('Error', 'Failed to delete WFH HR');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>🏠 Work From Home (WFH) HRs</Text>
          <Text style={styles.headerSub}>Remote HRs tagged by branch • Same HR incentives</Text>
        </View>
        <TouchableOpacity style={styles.addHeaderBtn} onPress={openCreateModal}>
          <Text style={styles.addHeaderBtnText}>+ Add</Text>
        </TouchableOpacity>
        {onClose && (
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search WFH HR name, branch, code..."
          placeholderTextColor="#94a3b8"
        />
      </View>

      {/* Branch Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterContent}
      >
        <TouchableOpacity
          style={[styles.filterChip, branchFilter === 'all' && styles.filterChipActive]}
          onPress={() => setBranchFilter('all')}
        >
          <Text style={[styles.filterChipText, branchFilter === 'all' && styles.filterChipTextActive]}>
            All ({wfhHrs.length})
          </Text>
        </TouchableOpacity>
        {availableBranches.map((br) => {
          const count = wfhHrs.filter(
            (h) => String(h.branch || '').toLowerCase().trim() === br.toLowerCase().trim()
          ).length;
          const active = branchFilter.toLowerCase() === br.toLowerCase();
          return (
            <TouchableOpacity
              key={br}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setBranchFilter(br)}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                🏢 {br} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* List */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Loading WFH HRs...</Text>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {filteredHrs.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>🏠</Text>
              <Text style={styles.emptyTitle}>No Work From HRs Found</Text>
              <Text style={styles.emptySub}>Tap "+ Add" to create a Work From HR with their branch.</Text>
            </View>
          ) : (
            filteredHrs.map((hr) => {
              const st = statsMap[String(hr.referralCode || '').toLowerCase().trim()] || {
                applied: 0,
                closed: 0,
                incentive: 0,
              };
              return (
                <View key={hr.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Text style={styles.hrName}>{hr.name}</Text>
                        <View style={styles.wfhBadge}>
                          <Text style={styles.wfhBadgeText}>🏠 Work From HR</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                        <View style={styles.branchBadge}>
                          <Text style={styles.branchBadgeText}>🏢 {hr.branch || 'Unassigned'}</Text>
                        </View>
                        <View style={styles.codeBadge}>
                          <Text style={styles.codeBadgeText}>{hr.referralCode}</Text>
                        </View>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <TouchableOpacity style={styles.iconBtn} onPress={() => openEditModal(hr)}>
                        <Text style={{ fontSize: 13 }}>✏️</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.iconBtn, { backgroundColor: '#fee2e2' }]}
                        onPress={() => handleDelete(hr)}
                      >
                        <Text style={{ fontSize: 13 }}>🗑️</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text style={styles.metaText}>✉️ {hr.email}</Text>
                  {!!hr.mobile && <Text style={styles.metaText}>📞 {hr.mobile}</Text>}

                  <View style={styles.statsRow}>
                    <View style={styles.statBox}>
                      <Text style={styles.statLabel}>Applied</Text>
                      <Text style={[styles.statVal, { color: '#2563eb' }]}>{st.applied}</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Text style={styles.statLabel}>Closed</Text>
                      <Text style={[styles.statVal, { color: '#16a34a' }]}>{st.closed}</Text>
                    </View>
                    <View style={styles.statBox}>
                      <Text style={styles.statLabel}>Incentive</Text>
                      <Text style={styles.statVal}>₹{st.incentive}</Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Create / Edit Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingHr ? 'Edit Work From HR' : 'Add New Work From HR'}
            </Text>

            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Full Name *"
              placeholderTextColor="#94a3b8"
            />
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="Email *"
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor="#94a3b8"
            />
            <TextInput
              style={styles.input}
              value={mobile}
              onChangeText={setMobile}
              placeholder="Mobile Number"
              keyboardType="phone-pad"
              placeholderTextColor="#94a3b8"
            />
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder={editingHr ? 'New Password (optional)' : 'Password *'}
              secureTextEntry
              placeholderTextColor="#94a3b8"
            />

            <Text style={styles.fieldLabel}>Select Branch *</Text>
            <View style={styles.branchPickerRow}>
              {DEFAULT_BRANCHES.map((b) => (
                <TouchableOpacity
                  key={b}
                  style={[styles.branchOption, branch === b && styles.branchOptionActive]}
                  onPress={() => setBranch(b)}
                >
                  <Text style={[styles.branchOptionText, branch === b && styles.branchOptionTextActive]}>
                    {b}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {branch === 'Other' && (
              <TextInput
                style={styles.input}
                value={customBranch}
                onChangeText={setCustomBranch}
                placeholder="Enter Custom Branch Name *"
                placeholderTextColor="#94a3b8"
              />
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.saveBtnText}>
                  {saving ? 'Saving...' : editingHr ? 'Update' : 'Create WFH HR'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  header: {
    backgroundColor: '#1e3a8a',
    paddingTop: 18,
    paddingBottom: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  headerSub: { color: '#bfdbfe', fontSize: 11, marginTop: 2 },
  addHeaderBtn: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addHeaderBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },

  searchWrap: { backgroundColor: '#fff', paddingHorizontal: 12, paddingTop: 10 },
  searchInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0f172a',
  },
  filterScroll: { backgroundColor: '#fff', maxHeight: 52, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  filterContent: { paddingHorizontal: 12, paddingVertical: 10, gap: 8, alignItems: 'center' },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
  },
  filterChipActive: { backgroundColor: '#2563eb' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#fff' },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 10, color: '#64748b', fontSize: 13 },
  listContent: { padding: 14, paddingBottom: 36 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 28, alignItems: 'center', marginTop: 16 },
  emptyEmoji: { fontSize: 36, marginBottom: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 13, color: '#64748b', textAlign: 'center', marginTop: 4 },

  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 2,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  hrName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  wfhBadge: { backgroundColor: '#eff6ff', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  wfhBadgeText: { color: '#1d4ed8', fontSize: 11, fontWeight: '700' },
  branchBadge: { backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  branchBadgeText: { color: '#92400e', fontSize: 11, fontWeight: '700' },
  codeBadge: { backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  codeBadgeText: { color: '#334155', fontSize: 11, fontWeight: '700' },
  iconBtn: { backgroundColor: '#f1f5f9', padding: 7, borderRadius: 8 },
  metaText: { fontSize: 12, color: '#475569', marginTop: 2 },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 8,
    marginTop: 10,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statLabel: { fontSize: 10, color: '#64748b', fontWeight: '600' },
  statVal: { fontSize: 14, fontWeight: '800', color: '#0f172a', marginTop: 2 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: '#fff', borderRadius: 16, padding: 18 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a', marginBottom: 12 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: '#0f172a',
    marginBottom: 10,
  },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6 },
  branchPickerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  branchOption: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  branchOptionActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  branchOptionText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  branchOptionTextActive: { color: '#fff' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: { flex: 1, paddingVertical: 11, borderRadius: 8, backgroundColor: '#f1f5f9', alignItems: 'center' },
  cancelBtnText: { color: '#475569', fontWeight: '700' },
  saveBtn: { flex: 1, paddingVertical: 11, borderRadius: 8, backgroundColor: '#2563eb', alignItems: 'center' },
  saveBtnText: { color: '#fff', fontWeight: '700' },
});
