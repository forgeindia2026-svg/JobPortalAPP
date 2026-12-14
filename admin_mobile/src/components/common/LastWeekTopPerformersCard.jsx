import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import apiClient from '../../services/api';

export function getLastWeekMonToSatRange(nowInput = new Date()) {
  const d = new Date(nowInput);
  const day = d.getDay();
  const diffToCurrMon = day === 0 ? -6 : 1 - day;
  const lastMon = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToCurrMon - 7, 0, 0, 0, 0);
  const lastSat = new Date(lastMon.getFullYear(), lastMon.getMonth(), lastMon.getDate() + 5, 23, 59, 59, 999);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmt = (dt) => `${String(dt.getDate()).padStart(2, '0')} ${months[dt.getMonth()]}`;
  const shortLabel = `${fmt(lastMon)} - ${fmt(lastSat)}`;
  const weekKey = `${lastMon.getFullYear()}-${String(lastMon.getMonth() + 1).padStart(2, '0')}-${String(lastMon.getDate()).padStart(2, '0')}`;
  return { weekKey, start: lastMon, end: lastSat, shortLabel, label: `${shortLabel} ${lastSat.getFullYear()}` };
}

function normalizeBranch(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/bangalore|bengaluru/i.test(s)) return 'Bengaluru';
  if (/krishnagiri/i.test(s)) return 'Krishnagiri';
  if (/tirupattur|thirupattur/i.test(s)) return 'Tirupattur';
  if (/wfh|work\s*from\s*home/i.test(s)) return 'Work From Home';
  return s;
}

export default function LastWeekTopPerformersCard({
  hrs = [],
  branchManagers = [],
  currentUser = null,
  isAdmin = false,
  processFilter = 'all',
  onSelectHr = null,
}) {
  const defaultWeek = useMemo(() => getLastWeekMonToSatRange(new Date()), []);
  const [data, setData] = useState({
    weekKey: defaultWeek.weekKey,
    weekLabel: defaultWeek.shortLabel,
    fullWeekLabel: defaultWeek.label,
    winners: [],
    history: [],
  });
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editWeekLabel, setEditWeekLabel] = useState(defaultWeek.shortLabel);
  const [branchSelections, setBranchSelections] = useState({});

  const loadTopPerformers = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/users/top-performers');
      const json = res?.data || res || {};
      setData({
        weekKey: json.weekKey || defaultWeek.weekKey,
        weekLabel: json.weekLabel || defaultWeek.shortLabel,
        fullWeekLabel: json.fullWeekLabel || defaultWeek.label,
        winners: Array.isArray(json.winners) ? json.winners : [],
        history: Array.isArray(json.history) ? json.history : [],
      });
    } catch {
      // ignore transient error
    }
  }, [defaultWeek.weekKey, defaultWeek.shortLabel, defaultWeek.label]);

  useEffect(() => {
    loadTopPerformers();
  }, [loadTopPerformers]);

  const cleanHrs = useMemo(
    () =>
      (hrs || []).filter(
        (h) => h && h.name !== '__FOLLOW_UP_HR_MARKER__' && !String(h.email || '').startsWith('fu_')
      ),
    [hrs]
  );

  const allBranches = useMemo(() => {
    const set = new Set(['Krishnagiri', 'Bengaluru', 'Tirupattur', 'Work From Home']);
    (branchManagers || []).forEach((bm) => {
      const b = normalizeBranch(bm?.branch || bm?.location);
      if (b) set.add(b);
    });
    cleanHrs.forEach((h) => {
      const b = normalizeBranch(h?.branch || (h?.role === 'wfh_hr' ? 'Work From Home' : ''));
      if (b) set.add(b);
    });
    (data.winners || []).forEach((w) => {
      const b = normalizeBranch(w?.branch);
      if (b) set.add(b);
    });
    return Array.from(set);
  }, [branchManagers, cleanHrs, data.winners]);

  const openPickerModal = () => {
    const map = {};
    allBranches.forEach((b) => {
      const existingList = (data.winners || []).filter(
        (w) => normalizeBranch(w.branch).toLowerCase() === b.toLowerCase()
      );
      map[b] = existingList.map((w) => String(w.hrId || '')).filter(Boolean);
    });
    setBranchSelections(map);
    setEditWeekLabel(defaultWeek.shortLabel);
    setShowPickerModal(true);
  };

  const toggleBranchHr = (branchName, hrId) => {
    const idStr = String(hrId);
    setBranchSelections((prev) => {
      const list = Array.isArray(prev[branchName]) ? prev[branchName] : [];
      const exists = list.includes(idStr);
      return {
        ...prev,
        [branchName]: exists ? list.filter((id) => id !== idStr) : [...list, idStr],
      };
    });
  };

  const handleSaveSelections = async () => {
    try {
      setSaving(true);
      const winners = [];
      allBranches.forEach((branchName) => {
        const selectedIds = Array.isArray(branchSelections[branchName]) ? branchSelections[branchName] : [];
        selectedIds.forEach((hrId) => {
          const hrDoc = cleanHrs.find((h) => String(h.id) === String(hrId));
          if (!hrDoc) return;
          winners.push({
            branch: branchName,
            hrId: hrDoc.id,
            name: hrDoc.name || 'HR Executive',
            referralCode: hrDoc.referralCode || '',
            profilePhoto: hrDoc.profilePhoto || '',
            processType: hrDoc.processType || 'regular',
            badgeTitle: '🌟 Top Performer',
          });
        });
      });

      await apiClient.put('/api/users/top-performers', {
        weekKey: defaultWeek.weekKey,
        weekLabel: editWeekLabel.trim() || defaultWeek.shortLabel,
        fullWeekLabel: defaultWeek.label,
        winners,
      });
      setShowPickerModal(false);
      Alert.alert('Saved', 'Last Week Top Performers updated!');
      await loadTopPerformers();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || 'Failed to save top performers.');
    } finally {
      setSaving(false);
    }
  };

  const visibleWinners = useMemo(() => {
    return (data.winners || []).filter((w) => {
      if (!processFilter || processFilter === 'all') return true;
      return (w.processType || 'regular') === processFilter;
    });
  }, [data.winners, processFilter]);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={styles.title}>🌟 Last Week Top Performers</Text>
          <View style={styles.headerBadges}>
            <View style={styles.weekBadge}>
              <Text style={styles.weekBadgeText}>📅 {data.weekLabel} (Mon–Sat)</Text>
            </View>
            {isAdmin && (
              <TouchableOpacity onPress={openPickerModal} style={styles.chooseBtn}>
                <Text style={styles.chooseBtnText}>✏️ Choose</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setShowHistoryModal(true)} style={styles.histBtn}>
              <Text style={styles.histBtnText}>🕒 History →</Text>
            </TouchableOpacity>
          </View>
        </View>
        <Text style={styles.sub}>Multiple Top Performers allowed per Branch • Selected by Admin</Text>
      </View>

      {visibleWinners.length === 0 ? (
        <Text style={styles.emptyText}>
          {isAdmin
            ? 'Tap "Choose" to select Top Performers from each branch!'
            : 'Last week top performers not announced yet.'}
        </Text>
      ) : (
        visibleWinners.map((winner, idx) => {
          const rowBg = idx === 0 ? '#2563eb' : idx === 1 ? '#7c3aed' : idx === 2 ? '#059669' : '#0f172a';
          const isMe = Boolean(
            currentUser &&
              ((winner.hrId && String(winner.hrId) === String(currentUser.id)) ||
                (winner.referralCode &&
                  String(winner.referralCode).toLowerCase() === String(currentUser.referralCode || '').toLowerCase()))
          );

          return (
            <TouchableOpacity
              key={`${winner.branch}_${winner.hrId || idx}`}
              activeOpacity={onSelectHr ? 0.8 : 1}
              onPress={() => onSelectHr && winner.hrId && onSelectHr({ id: winner.hrId, name: winner.name, referralCode: winner.referralCode })}
              style={[
                styles.rowCard,
                {
                  backgroundColor: rowBg,
                  borderColor: isMe ? '#facc15' : 'rgba(255, 255, 255, 0.22)',
                  borderWidth: isMe ? 2 : 1,
                },
              ]}
            >
              <View style={styles.rowLeft}>
                <View style={styles.avatarCircle}>
                  {winner.profilePhoto ? (
                    <Image source={{ uri: winner.profilePhoto }} style={styles.avatarImg} />
                  ) : (
                    <Text style={[styles.avatarInitial, { color: rowBg }]}>
                      {String(winner.name || 'T').charAt(0).toUpperCase()}
                    </Text>
                  )}
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.nameText} numberOfLines={1}>{winner.name}</Text>
                    <View style={styles.rankPill}>
                      <Text style={styles.rankPillText}>{winner.badgeTitle || '🌟 Top Performer'}</Text>
                    </View>
                    {isMe && (
                      <View style={styles.youPill}>
                        <Text style={styles.youPillText}>★ You</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.metaRow}>
                    <View style={styles.branchPill}>
                      <Text style={styles.branchPillText}>📍 {winner.branch}</Text>
                    </View>
                    <View style={styles.procPill}>
                      <Text style={styles.procPillText}>
                        {winner.processType === 'training' ? '🎓 Training' : '💼 Regular'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <View style={styles.scoreBox}>
                <Text style={{ fontSize: 16 }}>🏆</Text>
                <Text style={styles.scoreLbl}>TOP</Text>
              </View>
            </TouchableOpacity>
          );
        })
      )}

      {/* Admin Picker Modal */}
      {isAdmin && (
        <Modal visible={showPickerModal} transparent animationType="slide" onRequestClose={() => setShowPickerModal(false)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.modalBox}>
              <View style={styles.modalHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>🌟 Choose Top Performers</Text>
                  <Text style={styles.modalSub}>Tap one or multiple winners per branch</Text>
                </View>
                <TouchableOpacity onPress={() => setShowPickerModal(false)}>
                  <Text style={styles.modalClose}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={{ padding: 14 }}>
                <Text style={styles.inputLabel}>Last Week Label (Mon–Sat)</Text>
                <TextInput
                  style={styles.textInput}
                  value={editWeekLabel}
                  onChangeText={setEditWeekLabel}
                  placeholder="30 Nov - 05 Dec"
                />

                {allBranches.map((branchName) => {
                  const branchHrs = cleanHrs.filter(
                    (h) =>
                      normalizeBranch(h.branch || (h.role === 'wfh_hr' ? 'Work From Home' : '')).toLowerCase() ===
                      branchName.toLowerCase()
                  );
                  const options = branchHrs.length > 0 ? branchHrs : cleanHrs;
                  const selectedIds = Array.isArray(branchSelections[branchName]) ? branchSelections[branchName] : [];

                  return (
                    <View key={branchName} style={styles.branchPickerCard}>
                      <Text style={styles.branchPickerTitle}>
                        📍 {branchName} ({selectedIds.length} selected)
                      </Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
                        <TouchableOpacity
                          style={[styles.hrChip, selectedIds.length === 0 && styles.hrChipSelected]}
                          onPress={() => setBranchSelections((p) => ({ ...p, [branchName]: [] }))}
                        >
                          <Text style={[styles.hrChipText, selectedIds.length === 0 && styles.hrChipTextSelected]}>Clear</Text>
                        </TouchableOpacity>
                        {options.map((h) => {
                          const active = selectedIds.includes(String(h.id));
                          return (
                            <TouchableOpacity
                              key={h.id}
                              style={[styles.hrChip, active && styles.hrChipSelected]}
                              onPress={() => toggleBranchHr(branchName, h.id)}
                            >
                              <Text style={[styles.hrChipText, active && styles.hrChipTextSelected]}>
                                {active ? '✅ ' : '➕ '}{h.name}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  );
                })}
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowPickerModal(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} disabled={saving} onPress={handleSaveSelections}>
                  <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Winners'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* History Modal */}
      <Modal visible={showHistoryModal} transparent animationType="slide" onRequestClose={() => setShowHistoryModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>🕒 Weekly Top Performers History</Text>
              <TouchableOpacity onPress={() => setShowHistoryModal(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ padding: 14 }}>
              {(data.history || []).length === 0 ? (
                <Text style={styles.emptyText}>No saved weekly history yet.</Text>
              ) : (
                (data.history || []).map((wk, wIdx) => (
                  <View key={wk.weekKey || wIdx} style={styles.histCard}>
                    <Text style={styles.histWeekTitle}>📅 {wk.weekLabel || wk.weekKey} (Mon–Sat)</Text>
                    {(wk.winners || []).map((w, idx) => (
                      <View key={idx} style={styles.histRow}>
                        <Text style={styles.histWinner}>🌟 {w.name}</Text>
                        <Text style={styles.histBranch}>📍 {w.branch}</Text>
                      </View>
                    ))}
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 2,
  },
  header: { marginBottom: 10 },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  title: { fontSize: 15.5, fontWeight: '800', color: '#0f172a' },
  headerBadges: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  weekBadge: { backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fcd34d', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  weekBadgeText: { fontSize: 10, fontWeight: '800', color: '#92400e' },
  chooseBtn: { backgroundColor: '#059669', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 },
  chooseBtnText: { fontSize: 10, fontWeight: '800', color: '#fff' },
  histBtn: { backgroundColor: '#1e3a8a', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 3 },
  histBtnText: { fontSize: 10, fontWeight: '800', color: '#fff' },
  sub: { fontSize: 11.5, color: '#64748b', marginTop: 4 },
  emptyText: { textAlign: 'center', color: '#94a3b8', fontSize: 12, paddingVertical: 14 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    borderRadius: 14,
    marginBottom: 8,
    gap: 8,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#facc15',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitial: { fontSize: 16, fontWeight: '900' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' },
  nameText: { fontSize: 14.5, fontWeight: '800', color: '#fff' },
  rankPill: { backgroundColor: '#facc15', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 },
  rankPillText: { color: '#0f172a', fontSize: 9.5, fontWeight: '900' },
  youPill: { backgroundColor: '#10b981', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 },
  youPillText: { color: '#fff', fontSize: 9.5, fontWeight: '900' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  branchPill: { backgroundColor: 'rgba(255,255,255,0.22)', borderColor: 'rgba(255,255,255,0.35)', borderWidth: 1, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 },
  branchPillText: { fontSize: 9.5, fontWeight: '700', color: '#fff' },
  procPill: { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.28)', borderWidth: 1, borderRadius: 7, paddingHorizontal: 6, paddingVertical: 1 },
  procPillText: { fontSize: 9.5, fontWeight: '800', color: '#e0f2fe' },
  scoreBox: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderColor: 'rgba(255,255,255,0.35)',
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  scoreLbl: { fontSize: 8.5, fontWeight: '900', color: '#fef08a', marginTop: 1 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '85%' },
  modalHead: { backgroundColor: '#0f172a', padding: 14, borderTopLeftRadius: 20, borderTopRightRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: '#fff', fontSize: 15, fontWeight: '900' },
  modalSub: { color: '#cbd5e1', fontSize: 11, marginTop: 2 },
  modalClose: { color: '#cbd5e1', fontSize: 18, fontWeight: '800', paddingHorizontal: 4 },
  inputLabel: { fontSize: 11.5, fontWeight: '800', color: '#475569', marginBottom: 4 },
  textInput: { backgroundColor: '#f8fafc', borderRadius: 9, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, fontWeight: '700', marginBottom: 12, color: '#0f172a' },
  branchPickerCard: { backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#cbd5e1', padding: 10, marginBottom: 10 },
  branchPickerTitle: { fontSize: 13, fontWeight: '900', color: '#0f172a' },
  hrChip: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 12, paddingVertical: 6, marginRight: 6 },
  hrChipSelected: { backgroundColor: '#059669', borderColor: '#059669' },
  hrChipText: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  hrChipTextSelected: { color: '#fff' },
  modalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, padding: 14, borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 9, borderWidth: 1, borderColor: '#cbd5e1' },
  cancelBtnText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  saveBtn: { backgroundColor: '#059669', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 9 },
  saveBtnText: { fontSize: 12, fontWeight: '800', color: '#fff' },
  histCard: { backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#cbd5e1', padding: 10, marginBottom: 10 },
  histWeekTitle: { fontSize: 12.5, fontWeight: '900', color: '#0f172a', marginBottom: 6 },
  histRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  histWinner: { fontSize: 12.5, fontWeight: '700', color: '#0f172a' },
  histBranch: { fontSize: 11, fontWeight: '800', color: '#1d4ed8' },
});
