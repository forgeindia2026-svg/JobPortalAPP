import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Share,
  RefreshControl,
} from 'react-native';
import apiClient from '../../services/api';

const API_BASE = apiClient.defaults?.baseURL || 'http://15.206.90.96:5000';

const getTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatWhatsAppText = (report) => {
  const total = (report.members || []).reduce((s, m) => s + (m.isAbsent ? 0 : Number(m.appliedCount || 0)), 0);
  let text = `Today applied ${total} candidate\n\n`;
  (report.members || []).forEach((m) => {
    text += m.isAbsent ? `${m.name}: Absent\n` : `${m.name}: ${m.appliedCount || 0}\n`;
  });
  text += '\n';
  if (report.closersCount > 0) {
    text += `Today Closers: ${report.closersCount}\n`;
  } else {
    text += `Today No Closer\n`;
  }
  if (report.interviewSchedules && report.interviewSchedules.length > 0) {
    text += `\nInterview Scheduled ${report.interviewScheduleLabel || 'Today'}:\n`;
    report.interviewSchedules.forEach((s) => {
      text += `${s.name}: ${s.count}\n`;
    });
  }
  return text.trim();
};

export default function TlDailyReportScreen({ currentUser }) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [report, setReport] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const [interviewLabel, setInterviewLabel] = useState('Monday');
  const [newInterviewName, setNewInterviewName] = useState('');
  const [newInterviewCount, setNewInterviewCount] = useState('');

  const fetchDraft = useCallback(async () => {
    if (!currentUser?._id) return;
    setLoading(true);
    try {
      // First try to get existing submitted report
      const existing = await apiClient.get(
        `/api/tl-reports?teamLeaderId=${currentUser._id}&date=${selectedDate}`
      );
      if (existing.data && existing.data.length > 0) {
        setReport(existing.data[0]);
        setInterviewLabel(existing.data[0].interviewScheduleLabel || 'Monday');
        setSubmitted(true);
        setLoading(false);
        return;
      }
      // Otherwise get auto-draft
      const res = await apiClient.get(
        `/api/tl-reports/auto-draft?teamLeaderId=${currentUser._id}&branch=${currentUser.branch || ''}&date=${selectedDate}`
      );
      setReport(res.data);
      setSubmitted(false);
    } catch (err) {
      Alert.alert('Error', 'Failed to load report draft');
    } finally {
      setLoading(false);
    }
  }, [currentUser, selectedDate]);

  useEffect(() => {
    fetchDraft();
  }, [fetchDraft]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchDraft();
    setRefreshing(false);
  }, [fetchDraft]);

  const toggleAbsent = (index) => {
    setReport((prev) => {
      const members = [...(prev.members || [])];
      members[index] = { ...members[index], isAbsent: !members[index].isAbsent };
      return { ...prev, members };
    });
  };

  const updateMemberCount = (index, val) => {
    setReport((prev) => {
      const members = [...(prev.members || [])];
      members[index] = { ...members[index], appliedCount: val };
      return { ...prev, members };
    });
  };

  const addInterviewEntry = () => {
    if (!newInterviewName.trim()) {
      Alert.alert('Error', 'Please enter HR name');
      return;
    }
    setReport((prev) => ({
      ...prev,
      interviewSchedules: [
        ...(prev.interviewSchedules || []),
        { name: newInterviewName.trim(), count: parseInt(newInterviewCount) || 1 },
      ],
    }));
    setNewInterviewName('');
    setNewInterviewCount('');
  };

  const removeInterviewEntry = (index) => {
    setReport((prev) => {
      const arr = [...(prev.interviewSchedules || [])];
      arr.splice(index, 1);
      return { ...prev, interviewSchedules: arr };
    });
  };

  const handleSubmit = async () => {
    if (!report) return;
    setSubmitting(true);
    try {
      const payload = {
        ...report,
        date: selectedDate,
        teamLeaderId: currentUser._id,
        teamLeaderName: currentUser.name,
        branch: currentUser.branch || report.branch,
        interviewScheduleLabel: interviewLabel,
        totalApplied: (report.members || []).reduce(
          (s, m) => s + (m.isAbsent ? 0 : Number(m.appliedCount || 0)),
          0
        ),
      };
      await apiClient.post('/api/tl-reports', payload);
      setSubmitted(true);
      Alert.alert('✅ Success', 'Daily report submitted! Admin will be notified.');
    } catch (err) {
      Alert.alert('Error', 'Failed to submit report');
    } finally {
      setSubmitting(false);
    }
  };

  const handleShare = async () => {
    if (!report) return;
    const text = formatWhatsAppText({ ...report, interviewScheduleLabel: interviewLabel });
    await Share.share({ message: text });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading daily report...</Text>
      </View>
    );
  }

  if (!report) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Could not load report. Please try again.</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={fetchDraft}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const totalApplied = (report.members || []).reduce(
    (s, m) => s + (m.isAbsent ? 0 : Number(m.appliedCount || 0)),
    0
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Header */}
      <View style={styles.headerCard}>
        <Text style={styles.headerTitle}>📋 Daily Team Report</Text>
        <Text style={styles.headerSub}>{currentUser?.name} • {report.branch || 'Branch'}</Text>
        <View style={styles.datePicker}>
          <Text style={styles.dateLabel}>Date: {selectedDate}</Text>
        </View>
        {submitted && (
          <View style={styles.submittedBadge}>
            <Text style={styles.submittedBadgeText}>✅ Submitted</Text>
          </View>
        )}
      </View>

      {/* Total */}
      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Today Applied</Text>
        <Text style={styles.totalValue}>{totalApplied} Candidates</Text>
      </View>

      {/* Members */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>👥 Team Members</Text>
        {(report.members || []).map((member, idx) => (
          <View key={idx} style={[styles.memberRow, member.isAbsent && styles.memberRowAbsent]}>
            <View style={styles.memberInfo}>
              <Text style={styles.memberName}>{member.name}</Text>
              {!member.isAbsent && (
                <TextInput
                  style={styles.countInput}
                  value={String(member.appliedCount || 0)}
                  onChangeText={(v) => updateMemberCount(idx, v)}
                  keyboardType="numeric"
                  placeholder="Count"
                />
              )}
              {member.isAbsent && (
                <Text style={styles.absentLabel}>Absent</Text>
              )}
            </View>
            <TouchableOpacity
              style={[styles.absentBtn, member.isAbsent && styles.absentBtnActive]}
              onPress={() => toggleAbsent(idx)}
            >
              <Text style={[styles.absentBtnText, member.isAbsent && styles.absentBtnTextActive]}>
                {member.isAbsent ? '✗ Absent' : '✓ Present'}
              </Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* Closers */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🏆 Closers Today</Text>
        <TextInput
          style={styles.closerInput}
          value={String(report.closersCount || 0)}
          onChangeText={(v) => setReport((p) => ({ ...p, closersCount: v }))}
          keyboardType="numeric"
          placeholder="Number of closers"
        />
      </View>

      {/* Interview Schedule */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📅 Interview Scheduled</Text>
        <TextInput
          style={styles.labelInput}
          value={interviewLabel}
          onChangeText={setInterviewLabel}
          placeholder="Day (e.g. Monday)"
        />
        {(report.interviewSchedules || []).map((entry, idx) => (
          <View key={idx} style={styles.interviewRow}>
            <Text style={styles.interviewEntryText}>{entry.name}: {entry.count}</Text>
            <TouchableOpacity onPress={() => removeInterviewEntry(idx)}>
              <Text style={styles.removeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}
        <View style={styles.addInterviewRow}>
          <TextInput
            style={[styles.addInterviewInput, { flex: 2 }]}
            value={newInterviewName}
            onChangeText={setNewInterviewName}
            placeholder="HR Name"
          />
          <TextInput
            style={[styles.addInterviewInput, { flex: 1, marginLeft: 8 }]}
            value={newInterviewCount}
            onChangeText={setNewInterviewCount}
            keyboardType="numeric"
            placeholder="Count"
          />
          <TouchableOpacity style={styles.addBtn} onPress={addInterviewEntry}>
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Notes */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📝 Notes (Optional)</Text>
        <TextInput
          style={styles.notesInput}
          value={report.notes || ''}
          onChangeText={(v) => setReport((p) => ({ ...p, notes: v }))}
          placeholder="Any additional notes..."
          multiline
          numberOfLines={3}
        />
      </View>

      {/* Action Buttons */}
      <View style={styles.actionRow}>
        <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
          <Text style={styles.shareBtnText}>📤 Share WhatsApp</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>{submitted ? '🔄 Update Report' : '✅ Submit Report'}</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9' },
  content: { padding: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 12, color: '#64748b', fontSize: 14 },
  errorText: { color: '#ef4444', fontSize: 14, textAlign: 'center' },
  retryBtn: { marginTop: 16, backgroundColor: '#2563eb', borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
  retryBtnText: { color: '#fff', fontWeight: '700' },

  headerCard: {
    backgroundColor: '#2563eb',
    borderRadius: 14,
    padding: 18,
    marginBottom: 14,
  },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  headerSub: { color: '#bfdbfe', fontSize: 13, marginTop: 4 },
  datePicker: { marginTop: 10, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 8, padding: 8 },
  dateLabel: { color: '#fff', fontSize: 13, fontWeight: '600' },
  submittedBadge: { marginTop: 8, backgroundColor: '#16a34a', borderRadius: 6, paddingHorizontal: 12, paddingVertical: 4, alignSelf: 'flex-start' },
  submittedBadgeText: { color: '#fff', fontWeight: '700', fontSize: 12 },

  totalCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  totalLabel: { color: '#64748b', fontSize: 13 },
  totalValue: { color: '#0f172a', fontSize: 28, fontWeight: '800', marginTop: 4 },

  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 10 },

  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  memberRowAbsent: { opacity: 0.65 },
  memberInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  memberName: { fontSize: 14, fontWeight: '600', color: '#1e293b', flex: 1 },
  countInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    width: 60,
    fontSize: 14,
    color: '#0f172a',
    textAlign: 'center',
  },
  absentLabel: { color: '#ef4444', fontSize: 12, fontWeight: '600' },
  absentBtn: {
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#dcfce7',
    marginLeft: 8,
  },
  absentBtnActive: { backgroundColor: '#fee2e2' },
  absentBtnText: { fontSize: 11, fontWeight: '700', color: '#16a34a' },
  absentBtnTextActive: { color: '#dc2626' },

  closerInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: '#0f172a',
  },
  labelInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: '#0f172a',
    marginBottom: 8,
  },
  interviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  interviewEntryText: { fontSize: 14, color: '#334155' },
  removeBtn: { color: '#ef4444', fontSize: 16, fontWeight: '700', paddingHorizontal: 8 },
  addInterviewRow: { flexDirection: 'row', marginTop: 10, alignItems: 'center' },
  addInterviewInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0f172a',
  },
  addBtn: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginLeft: 8,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  notesInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    textAlignVertical: 'top',
    minHeight: 80,
  },

  actionRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  shareBtn: {
    flex: 1,
    backgroundColor: '#25D366',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  shareBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  submitBtn: {
    flex: 1,
    backgroundColor: '#2563eb',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
