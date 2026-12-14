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
  Share,
  Image,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AdminHeader from '../../components/common/AdminHeader';
import HrAttendanceSalaryScreen from '../Common/HrAttendanceSalaryScreen';
import OfficeExpensesScreen from '../Common/OfficeExpensesScreen';
import QuickAttendanceBar from '../../components/common/QuickAttendanceBar';
import apiClient from '../../services/api';
import { ACTIVE_API_URL } from '../../constants/config';

const getCurrentMonthIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
};

const getTodayDateIst = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
};

const REVIEW_STYLE = {
  Submitted: { bg: '#eff6ff', text: '#1d4ed8' },
  Reviewed: { bg: '#dcfce7', text: '#15803d' },
  'Needs Changes': { bg: '#fef3c7', text: '#b45309' },
};

export default function ItTeamDashboardScreen({ currentUser, onLogout }) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('daily_report'); // 'daily_report' | 'projects' | 'attendance' | 'salary' | 'expenses'
  const [selectedMonth] = useState(getCurrentMonthIst());

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [myProjects, setMyProjects] = useState([]);
  const [projectOptions, setProjectOptions] = useState(['General IT Work']);
  const [reports, setReports] = useState([]);
  const [editingProj, setEditingProj] = useState(null);
  const [previewImg, setPreviewImg] = useState('');

  const [form, setForm] = useState({
    date: getTodayDateIst(),
    projectName: 'General IT Work',
    customProject: '',
    taskStatus: 'In Progress',
    hoursWorked: '8',
    tasksCompleted: '',
    blockers: '',
    demoOrCommitLink: '',
  });

  const loadData = useCallback(async () => {
    try {
      const uid = currentUser?.id || currentUser?._id;
      const [projRes, repRes] = await Promise.all([
        apiClient.get(`/api/it-team/projects?itUserId=${encodeURIComponent(uid)}&memberName=${encodeURIComponent(currentUser?.name || '')}&branch=${encodeURIComponent(currentUser?.branch || '')}`).catch(() => ({ data: {} })),
        apiClient.get(`/api/it-team/reports?month=${selectedMonth}&itUserId=${encodeURIComponent(uid)}`).catch(() => ({ data: {} })),
      ]);

      const pList = projRes?.data?.myProjects || [];
      const opts = projRes?.data?.projectOptions || [];
      setMyProjects(pList);
      const mergedOpts = Array.from(new Set([...opts, 'General IT Work']));
      setProjectOptions(mergedOpts);
      setForm((prev) => ({
        ...prev,
        projectName: mergedOpts.includes(prev.projectName) ? prev.projectName : (mergedOpts[0] || 'General IT Work'),
      }));

      setReports(repRes?.data?.reports || []);
    } catch (err) {
      console.log('IT Team load error:', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser, selectedMonth]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  const handleSubmitReport = async () => {
    const resolvedProj = form.projectName === '__CUSTOM__' ? form.customProject : form.projectName;
    if (!resolvedProj?.trim() || !form.tasksCompleted.trim()) {
      Alert.alert('Validation', 'Please enter Project Name and Tasks Completed today.');
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post('/api/it-team/reports', {
        itUserId: currentUser?.id || currentUser?._id,
        itUserName: currentUser?.name,
        designation: currentUser?.designation || 'Developer',
        employeeCode: currentUser?.referralCode || '',
        branch: currentUser?.branch || 'Krishnagiri',
        date: form.date,
        projectName: resolvedProj.trim(),
        taskStatus: form.taskStatus,
        hoursWorked: Number(form.hoursWorked) || 8,
        tasksCompleted: form.tasksCompleted.trim(),
        blockers: form.blockers.trim(),
        demoOrCommitLink: form.demoOrCommitLink.trim(),
      });
      setForm((p) => ({
        ...p,
        tasksCompleted: '',
        blockers: '',
        demoOrCommitLink: '',
      }));
      Alert.alert('Submitted ✅', 'IT Daily Report submitted successfully!');
      await loadData();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareWhatsApp = (rep) => {
    const r = rep || form;
    const msg = [
      `💻 *IT DAILY WORK REPORT*`,
      `📅 Date: ${r.date}`,
      `👤 Name: ${r.itUserName || currentUser?.name} (${r.designation || currentUser?.designation || 'IT'})`,
      `📁 Project: ${r.projectName} [${r.taskStatus}]`,
      `✅ *Tasks Completed:*\n${r.tasksCompleted || '-'}`,
      r.demoOrCommitLink ? `🔗 Link: ${r.demoOrCommitLink}` : '',
    ].filter(Boolean).join('\n');
    Share.share({ message: msg });
  };

  const handleUpdateProjectStatus = async () => {
    if (!editingProj) return;
    setSubmitting(true);
    try {
      await apiClient.put(`/api/it-team/projects/${editingProj.id || editingProj._id}/status`, {
        status: editingProj.status,
        projectLink: editingProj.projectLink,
        notes: editingProj.notes,
      });
      setEditingProj(null);
      Alert.alert('Updated', 'Project status saved!');
      await loadData();
    } catch (err) {
      Alert.alert('Error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const todaySubmitted = useMemo(() => {
    const today = getTodayDateIst();
    return reports.some((r) => r.date === today);
  }, [reports]);

  return (
    <View style={[styles.root, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      <AdminHeader currentUser={currentUser} onLogout={onLogout} />

      {/* Horizontal Role Tabs */}
      <View style={styles.tabBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 8 }}>
          {[
            { key: 'daily_report', label: '📝 Daily Report' },
            { key: 'projects', label: `💻 Projects (${myProjects.length})` },
            { key: 'attendance', label: '⏰ Attendance' },
            { key: 'salary', label: '💰 Salary' },
            { key: 'expenses', label: '🧾 Expenses' },
          ].map((t) => (
            <TouchableOpacity
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              style={[styles.tabPill, activeTab === t.key && styles.tabPillActive]}
            >
              <Text style={[styles.tabText, activeTab === t.key && styles.tabTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {activeTab === 'attendance' || activeTab === 'salary' ? (
        <HrAttendanceSalaryScreen
          currentUser={currentUser}
          userRole="it_team"
          defaultSection={activeTab}
        />
      ) : activeTab === 'expenses' ? (
        <OfficeExpensesScreen
          currentUser={currentUser}
          userRole="it_team"
          branch={currentUser?.branch || ''}
        />
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 14, paddingBottom: 32 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
        >
          {/* Welcome Hero */}
          <View style={styles.heroCard}>
            <Text style={styles.heroTitle}>💻 {currentUser?.name}</Text>
            <Text style={styles.heroSub}>
              {currentUser?.designation || 'IT Team'} • {currentUser?.branch || 'FIC'} • {currentUser?.referralCode || 'IT'}
            </Text>
            <Text style={styles.heroBadge}>
              {todaySubmitted ? '✅ Today Daily Report Submitted' : '⏳ Today Daily Report Pending'}
            </Text>
          </View>

          <QuickAttendanceBar
            currentUser={currentUser}
            onOpenFullAttendance={() => setActiveTab('attendance')}
          />

          {activeTab === 'daily_report' && (
            <View>
              <View style={styles.card}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <Text style={styles.cardTitle}>Submit Daily Work Report</Text>
                  <TouchableOpacity onPress={() => handleShareWhatsApp(null)} style={styles.copyChip}>
                    <Text style={styles.copyChipText}>📋 Share</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.lbl}>Date (YYYY-MM-DD)</Text>
                <TextInput style={styles.input} value={form.date} onChangeText={(v) => setForm((p) => ({ ...p, date: v }))} />

                <Text style={styles.lbl}>Project Name *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {[...projectOptions, '__CUSTOM__'].map((opt) => (
                      <TouchableOpacity
                        key={opt}
                        onPress={() => setForm((p) => ({ ...p, projectName: opt }))}
                        style={[styles.chip, form.projectName === opt && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, form.projectName === opt && styles.chipTextActive]}>
                          {opt === '__CUSTOM__' ? '+ Custom' : opt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>

                {form.projectName === '__CUSTOM__' && (
                  <TextInput
                    style={styles.input}
                    placeholder="Enter project name..."
                    value={form.customProject}
                    onChangeText={(v) => setForm((p) => ({ ...p, customProject: v }))}
                  />
                )}

                <Text style={styles.lbl}>Task Status</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                  {['In Progress', 'Testing', 'Completed', 'Blocked'].map((st) => (
                    <TouchableOpacity
                      key={st}
                      onPress={() => setForm((p) => ({ ...p, taskStatus: st }))}
                      style={[styles.chip, form.taskStatus === st && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, form.taskStatus === st && styles.chipTextActive]}>{st}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.lbl}>Tasks Completed Today *</Text>
                <TextInput
                  style={[styles.input, { minHeight: 75, textAlignVertical: 'top' }]}
                  multiline
                  placeholder="Describe work completed today..."
                  value={form.tasksCompleted}
                  onChangeText={(v) => setForm((p) => ({ ...p, tasksCompleted: v }))}
                />

                <Text style={styles.lbl}>Commit / Demo URL (Optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="https://..."
                  value={form.demoOrCommitLink}
                  onChangeText={(v) => setForm((p) => ({ ...p, demoOrCommitLink: v }))}
                />

                <TouchableOpacity disabled={submitting} onPress={handleSubmitReport} style={styles.submitBtn}>
                  <Text style={styles.submitBtnText}>{submitting ? 'Submitting...' : '✅ Submit Daily Report'}</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.sectionHeader}>Submitted Reports ({selectedMonth})</Text>
              {loading ? (
                <ActivityIndicator color="#2563eb" style={{ marginTop: 20 }} />
              ) : reports.length === 0 ? (
                <Text style={styles.empty}>No daily reports submitted this month.</Text>
              ) : (
                reports.map((r, idx) => {
                  const st = REVIEW_STYLE[r.reviewStatus] || REVIEW_STYLE.Submitted;
                  return (
                    <View key={r.id || idx} style={styles.card}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontWeight: '800', color: '#0f172a' }}>#{idx + 1} • {r.date}</Text>
                        <View style={{ backgroundColor: st.bg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 }}>
                          <Text style={{ color: st.text, fontSize: 11, fontWeight: '800' }}>{r.reviewStatus || 'Submitted'}</Text>
                        </View>
                      </View>
                      <Text style={{ fontWeight: '700', color: '#2563eb', marginTop: 4 }}>{r.projectName} • {r.taskStatus}</Text>
                      <Text style={{ fontSize: 13, color: '#334155', marginTop: 4 }}>{r.tasksCompleted}</Text>
                      {r.adminFeedback ? (
                        <Text style={{ fontSize: 12, color: '#047857', fontWeight: '700', marginTop: 4 }}>Feedback: {r.adminFeedback}</Text>
                      ) : null}
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                        <TouchableOpacity onPress={() => handleShareWhatsApp(r)} style={styles.copyChip}>
                          <Text style={styles.copyChipText}>📋 Share</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}

          {activeTab === 'projects' && (
            <View>
              <Text style={styles.sectionHeader}>My Assigned IT Projects ({myProjects.length})</Text>
              {myProjects.length === 0 ? (
                <Text style={styles.empty}>No projects assigned under your name yet.</Text>
              ) : (
                myProjects.map((p, idx) => (
                  <View key={p.id || idx} style={styles.card}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontWeight: '800', fontSize: 15, color: '#0f172a', flex: 1 }}>{p.projectName}</Text>
                      <View style={{ backgroundColor: '#dbeafe', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10 }}>
                        <Text style={{ color: '#1d4ed8', fontSize: 11, fontWeight: '800' }}>{p.status || 'In Progress'}</Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>{p.memberRole} • Deadline: {p.deadline || 'N/A'}</Text>
                    {p.description ? <Text style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>{p.description}</Text> : null}
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                      {p.projectLink ? (
                        <TouchableOpacity onPress={() => Linking.openURL(p.projectLink)} style={styles.copyChip}>
                          <Text style={styles.copyChipText}>🔗 Open Link</Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity onPress={() => setEditingProj({ ...p })} style={[styles.copyChip, { backgroundColor: '#eff6ff', borderColor: '#2563eb' }]}>
                        <Text style={[styles.copyChipText, { color: '#1d4ed8' }]}>✏️ Update Status</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* Project Status Modal */}
      <Modal visible={Boolean(editingProj)} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.cardTitle}>Update • {editingProj?.projectName}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 10 }}>
              {['In Progress', 'Testing', 'Completed', 'Pending'].map((st) => (
                <TouchableOpacity key={st} onPress={() => setEditingProj((p) => ({ ...p, status: st }))} style={[styles.chip, editingProj?.status === st && styles.chipActive]}>
                  <Text style={[styles.chipText, editingProj?.status === st && styles.chipTextActive]}>{st}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={styles.input} placeholder="Live / Git URL" value={editingProj?.projectLink || ''} onChangeText={(v) => setEditingProj((p) => ({ ...p, projectLink: v }))} />
            <TextInput style={styles.input} placeholder="Notes" value={editingProj?.notes || ''} onChangeText={(v) => setEditingProj((p) => ({ ...p, notes: v }))} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity onPress={() => setEditingProj(null)} style={[styles.submitBtn, { flex: 1, backgroundColor: '#e2e8f0' }]}>
                <Text style={{ fontWeight: '700', color: '#334155' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleUpdateProjectStatus} style={[styles.submitBtn, { flex: 1 }]}>
                <Text style={styles.submitBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Proof Image Modal */}
      <Modal visible={Boolean(previewImg)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { alignItems: 'center' }]}>
            {previewImg ? <Image source={{ uri: previewImg }} style={{ width: '100%', height: 320, resizeMode: 'contain' }} /> : null}
            <TouchableOpacity onPress={() => setPreviewImg('')} style={[styles.submitBtn, { width: '100%', marginTop: 12 }]}>
              <Text style={styles.submitBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  tabBar: { backgroundColor: '#ffffff', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  tabPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f1f5f9' },
  tabPillActive: { backgroundColor: '#1e3a8a' },
  tabText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  tabTextActive: { color: '#ffffff' },
  heroCard: { backgroundColor: '#0f172a', borderRadius: 16, padding: 16, marginBottom: 14 },
  heroTitle: { fontSize: 18, fontWeight: '900', color: '#ffffff' },
  heroSub: { fontSize: 12, color: '#94a3b8', marginTop: 3 },
  heroBadge: { marginTop: 8, fontSize: 12, fontWeight: '800', color: '#86efac' },
  card: { backgroundColor: '#ffffff', borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  cardTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  lbl: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 10, fontSize: 14, backgroundColor: '#fff' },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1' },
  chipActive: { backgroundColor: '#1e293b', borderColor: '#1e293b' },
  chipText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#ffffff' },
  submitBtn: { backgroundColor: '#2563eb', paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  submitBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  copyChip: { backgroundColor: '#ecfdf5', borderWidth: 1, borderColor: '#a7f3d0', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  copyChipText: { fontSize: 11, fontWeight: '800', color: '#047857' },
  sectionHeader: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 10, marginTop: 4 },
  empty: { textAlign: 'center', color: '#94a3b8', padding: 24 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 16 },
  modalBox: { backgroundColor: '#fff', borderRadius: 16, padding: 16 },
});
