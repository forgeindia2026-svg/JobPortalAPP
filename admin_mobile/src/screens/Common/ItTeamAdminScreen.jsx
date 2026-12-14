import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Image,
  Linking,
} from 'react-native';
import apiClient from '../../services/api';
import { ACTIVE_API_URL } from '../../constants/config';

const DESIGNATIONS = [
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Mobile App Developer',
  'UI/UX Designer',
  'QA / Tester',
  'DevOps Engineer',
  'IT Support',
];
const BRANCHES = ['Krishnagiri', 'Bengaluru', 'Tirupattur', 'Work From Home'];

const getCurrentMonthIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
};

const normalizeBranch = (b) => {
  const raw = String(b || '').trim();
  const low = raw.toLowerCase();
  if (!low) return '';
  if (low.includes('krishnagiri')) return 'Krishnagiri';
  if (low.includes('bengaluru') || low.includes('bangalore') || low.includes('bangaluru')) return 'Bengaluru';
  if (low.includes('tirupattur') || low.includes('thirupattur')) return 'Tirupattur';
  if (low.includes('work from home') || low === 'wfh') return 'Work From Home';
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
};

export default function ItTeamAdminScreen({ currentUser, userRole = 'admin', branch = '' }) {
  const isBranchManager = userRole === 'branch_manager';
  const lockedBranch = isBranchManager ? normalizeBranch(branch || currentUser?.branch || '') : '';

  const [subTab, setSubTab] = useState('reports'); // 'reports' | 'members'
  const [selectedMonth] = useState(getCurrentMonthIst());
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [reportsData, setReportsData] = useState({ reports: [], stats: {} });
  const [members, setMembers] = useState([]);

  const [memberModal, setMemberModal] = useState(null);
  const [reviewModal, setReviewModal] = useState(null);
  const [previewImg, setPreviewImg] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const bQuery = lockedBranch ? `&branch=${encodeURIComponent(lockedBranch)}` : '';
      const [repRes, memRes] = await Promise.all([
        apiClient.get(`/api/it-team/reports?month=${selectedMonth}${bQuery}`).catch(() => ({ data: {} })),
        apiClient.get(`/api/it-team/members${lockedBranch ? `?branch=${encodeURIComponent(lockedBranch)}` : ''}`).catch(() => ({ data: [] })),
      ]);
      setReportsData(repRes?.data || { reports: [], stats: {} });
      setMembers(Array.isArray(memRes?.data) ? memRes.data : []);
    } catch (err) {
      console.log('IT Admin load error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedMonth, lockedBranch]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const handleSaveMember = async () => {
    if (!memberModal?.name || !memberModal?.email || (!memberModal?.id && !memberModal?.password)) {
      Alert.alert('Validation', 'Name, Email, and Password are required.');
      return;
    }
    setSaving(true);
    try {
      if (memberModal.id) {
        await apiClient.put(`/api/it-team/members/${memberModal.id}`, memberModal);
      } else {
        await apiClient.post('/api/it-team/members', memberModal);
      }
      setMemberModal(null);
      Alert.alert('Saved ✅', 'IT Team account saved!');
      await loadData();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMember = (m) => {
    Alert.alert('Delete Account', `Remove ${m.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/api/it-team/members/${m.id || m._id}`);
            await loadData();
          } catch (err) {
            Alert.alert('Error', err.message);
          }
        },
      },
    ]);
  };

  const handleSaveReview = async () => {
    if (!reviewModal) return;
    setSaving(true);
    try {
      await apiClient.put(`/api/it-team/reports/${reviewModal.id || reviewModal._id}`, {
        reviewStatus: reviewModal.reviewStatus,
        adminFeedback: reviewModal.adminFeedback,
        reviewedBy: currentUser?.name || userRole,
      });
      setReviewModal(null);
      Alert.alert('Saved', 'Report review updated!');
      await loadData();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (reportsData.reports || []).filter((r) => {
      if (!q) return true;
      return (
        String(r.itUserName || '').toLowerCase().includes(q) ||
        String(r.projectName || '').toLowerCase().includes(q) ||
        String(r.tasksCompleted || '').toLowerCase().includes(q)
      );
    });
  }, [reportsData.reports, searchQuery]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (members || []).filter((m) => {
      if (!q) return true;
      return (
        String(m.name || '').toLowerCase().includes(q) ||
        String(m.designation || '').toLowerCase().includes(q) ||
        String(m.email || '').toLowerCase().includes(q)
      );
    });
  }, [members, searchQuery]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>👨‍💻 IT Team & Daily Reports</Text>
          <Text style={styles.sub}>{lockedBranch || 'All Branches'} • {selectedMonth}</Text>
        </View>
        <TouchableOpacity
          onPress={() => setMemberModal({
            name: '',
            email: '',
            mobile: '',
            password: '',
            designation: 'Full Stack Developer',
            branch: lockedBranch || 'Krishnagiri',
            baseSalary: '',
          })}
          style={styles.addBtn}
        >
          <Text style={styles.addBtnText}>+ Add IT</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.switchRow}>
        <TouchableOpacity onPress={() => setSubTab('reports')} style={[styles.switchBtn, subTab === 'reports' && styles.switchBtnActive]}>
          <Text style={[styles.switchText, subTab === 'reports' && styles.switchTextActive]}>📝 Daily Reports ({reportsData.stats?.totalReports || 0})</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setSubTab('members')} style={[styles.switchBtn, subTab === 'members' && styles.switchBtnActive]}>
          <Text style={[styles.switchText, subTab === 'members' && styles.switchTextActive]}>👨‍💻 Accounts ({members.length})</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.kpiRow}>
        <View style={[styles.kpiBox, { backgroundColor: '#fff' }]}>
          <Text style={styles.kpiVal}>{reportsData.stats?.totalItMembers || members.length}</Text>
          <Text style={styles.kpiLbl}>IT Staff</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: '#ecfdf5' }]}>
          <Text style={styles.kpiVal}>{reportsData.stats?.submittedTodayCount || 0}</Text>
          <Text style={styles.kpiLbl}>Today In</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: '#fffbeb' }]}>
          <Text style={styles.kpiVal}>{reportsData.stats?.pendingTodayCount || 0}</Text>
          <Text style={styles.kpiLbl}>Pending</Text>
        </View>
      </View>

      <TextInput style={styles.searchInput} placeholder="Search member, project, tasks..." value={searchQuery} onChangeText={setSearchQuery} />

      {loading ? (
        <ActivityIndicator size="large" color="#2563eb" style={{ marginTop: 32 }} />
      ) : subTab === 'reports' ? (
        filteredReports.length === 0 ? (
          <Text style={styles.empty}>No IT daily reports found.</Text>
        ) : (
          filteredReports.map((r, i) => (
            <View key={r.id || i} style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.cardTitle}>#{i + 1} • {r.itUserName} ({r.date})</Text>
                <View style={{ backgroundColor: r.reviewStatus === 'Reviewed' ? '#dcfce7' : '#eff6ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: r.reviewStatus === 'Reviewed' ? '#15803d' : '#1d4ed8' }}>{r.reviewStatus || 'Submitted'}</Text>
                </View>
              </View>
              <Text style={styles.sub}>{r.projectName} • {r.taskStatus} • {r.branch}</Text>
              <Text style={{ fontSize: 13, color: '#1e293b', marginTop: 6 }}>{r.tasksCompleted}</Text>
              {r.adminFeedback ? <Text style={{ fontSize: 12, color: '#047857', fontWeight: '700', marginTop: 4 }}>Feedback: {r.adminFeedback}</Text> : null}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                {r.demoOrCommitLink ? (
                  <TouchableOpacity onPress={() => Linking.openURL(r.demoOrCommitLink)} style={styles.chipBtn}>
                    <Text style={styles.chipBtnText}>🔗 Link</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity onPress={() => setReviewModal({ ...r, reviewStatus: r.reviewStatus || 'Reviewed', adminFeedback: r.adminFeedback || '' })} style={[styles.chipBtn, { backgroundColor: '#eff6ff' }]}>
                  <Text style={[styles.chipBtnText, { color: '#1d4ed8' }]}>✅ Review</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )
      ) : (
        filteredMembers.length === 0 ? (
          <Text style={styles.empty}>No IT Team accounts created yet. Tap "+ Add IT".</Text>
        ) : (
          filteredMembers.map((m, i) => (
            <View key={m.id || i} style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={styles.cardTitle}>#{i + 1} • {m.name}</Text>
                <Text style={{ fontSize: 11, fontWeight: '800', color: '#1d4ed8' }}>{m.referralCode || 'IT'}</Text>
              </View>
              <Text style={styles.sub}>{m.designation || 'Developer'} • {m.branch} • ₹{(Number(m.baseSalary) || 0).toLocaleString('en-IN')}</Text>
              <Text style={styles.sub}>{m.email} • {m.mobile}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity onPress={() => setMemberModal({ ...m, password: '', baseSalary: String(m.baseSalary || '') })} style={styles.chipBtn}>
                  <Text style={styles.chipBtnText}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDeleteMember(m)} style={[styles.chipBtn, { backgroundColor: '#fef2f2' }]}>
                  <Text style={[styles.chipBtnText, { color: '#dc2626' }]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )
      )}

      {/* Add / Edit IT Member Modal */}
      <Modal visible={Boolean(memberModal)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalBox}>
            <Text style={styles.modalTitle}>{memberModal?.id ? 'Edit IT Member' : 'Add IT Member Account'}</Text>
            <TextInput style={styles.input} placeholder="Full Name *" value={memberModal?.name || ''} onChangeText={(v) => setMemberModal((p) => ({ ...p, name: v }))} />
            <TextInput style={styles.input} placeholder="Email *" keyboardType="email-address" value={memberModal?.email || ''} onChangeText={(v) => setMemberModal((p) => ({ ...p, email: v }))} />
            <TextInput style={styles.input} placeholder="Mobile" keyboardType="phone-pad" value={memberModal?.mobile || ''} onChangeText={(v) => setMemberModal((p) => ({ ...p, mobile: v }))} />
            <TextInput style={styles.input} placeholder={memberModal?.id ? 'New Password (optional)' : 'Password *'} secureTextEntry value={memberModal?.password || ''} onChangeText={(v) => setMemberModal((p) => ({ ...p, password: v }))} />
            <TextInput style={styles.input} placeholder="Monthly Base Salary (₹)" keyboardType="numeric" value={memberModal?.baseSalary || ''} onChangeText={(v) => setMemberModal((p) => ({ ...p, baseSalary: v }))} />
            <Text style={styles.lbl}>Designation</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {DESIGNATIONS.map((d) => (
                <TouchableOpacity key={d} onPress={() => setMemberModal((p) => ({ ...p, designation: d }))} style={[styles.chip, memberModal?.designation === d && styles.chipActive]}>
                  <Text style={[styles.chipText, memberModal?.designation === d && styles.chipTextActive]}>{d}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {!lockedBranch && (
              <>
                <Text style={styles.lbl}>Branch</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {BRANCHES.map((b) => (
                    <TouchableOpacity key={b} onPress={() => setMemberModal((p) => ({ ...p, branch: b }))} style={[styles.chip, memberModal?.branch === b && styles.chipActive]}>
                      <Text style={[styles.chipText, memberModal?.branch === b && styles.chipTextActive]}>{b}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setMemberModal(null)} style={[styles.modalBtn, { backgroundColor: '#e2e8f0' }]}>
                <Text style={{ fontWeight: '700', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={saving} onPress={handleSaveMember} style={[styles.modalBtn, { backgroundColor: '#2563eb' }]}>
                <Text style={{ fontWeight: '800', color: '#fff' }}>{saving ? 'Saving...' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Review Modal */}
      <Modal visible={Boolean(reviewModal)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Review Report • {reviewModal?.itUserName}</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
              {['Reviewed', 'Needs Changes', 'Submitted'].map((st) => (
                <TouchableOpacity key={st} onPress={() => setReviewModal((p) => ({ ...p, reviewStatus: st }))} style={[styles.chip, reviewModal?.reviewStatus === st && styles.chipActive]}>
                  <Text style={[styles.chipText, reviewModal?.reviewStatus === st && styles.chipTextActive]}>{st}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={styles.input} placeholder="Admin feedback..." value={reviewModal?.adminFeedback || ''} onChangeText={(v) => setReviewModal((p) => ({ ...p, adminFeedback: v }))} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setReviewModal(null)} style={[styles.modalBtn, { backgroundColor: '#e2e8f0' }]}>
                <Text style={{ fontWeight: '700', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity disabled={saving} onPress={handleSaveReview} style={[styles.modalBtn, { backgroundColor: '#059669' }]}>
                <Text style={{ fontWeight: '800', color: '#fff' }}>Save Review</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(previewImg)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { alignItems: 'center' }]}>
            {previewImg ? <Image source={{ uri: previewImg }} style={{ width: '100%', height: 320, resizeMode: 'contain' }} /> : null}
            <TouchableOpacity onPress={() => setPreviewImg('')} style={[styles.addBtn, { marginTop: 12 }]}>
              <Text style={styles.addBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { padding: 14, paddingBottom: 32 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10 },
  title: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  sub: { fontSize: 12, color: '#64748b' },
  addBtn: { backgroundColor: '#2563eb', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 12 },
  switchRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  switchBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center' },
  switchBtnActive: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  switchText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  switchTextActive: { color: '#1d4ed8' },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  kpiBox: { flex: 1, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  kpiVal: { fontSize: 16, fontWeight: '900', color: '#0f172a' },
  kpiLbl: { fontSize: 11, color: '#64748b', fontWeight: '700', marginTop: 2 },
  searchInput: { backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 12, paddingVertical: 9, marginBottom: 12 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  chipBtn: { backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  chipBtnText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1' },
  chipActive: { backgroundColor: '#1e293b', borderColor: '#1e293b' },
  chipText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#fff' },
  empty: { textAlign: 'center', color: '#94a3b8', padding: 28 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 16 },
  modalBox: { backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 12 },
  lbl: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 10, fontSize: 14 },
  modalBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
});
