import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import apiClient from '../../services/api';

const ROLE_GROUPS = [
  { id: 'all', lbl: 'All' },
  { id: 'hr', lbl: 'HR' },
  { id: 'tl', lbl: 'TL' },
  { id: 'managers', lbl: 'Managers' },
  { id: 'ops', lbl: 'Ops' },
  { id: 'it', lbl: 'IT' },
];

export default function ManageAttendanceAccessModal({ visible, onClose, onSaved }) {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [roleGroup, setRoleGroup] = useState('all');
  const [draftMap, setDraftMap] = useState({});

  const loadList = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/hr-ops/attendance/access-list');
      const list = Array.isArray(res?.data?.employees) ? res.data.employees : [];
      setEmployees(list);
      const map = {};
      list.forEach((e) => {
        map[e.hrId] = Boolean(e.canAccessAttendance);
      });
      setDraftMap(map);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Failed to load employees list');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) loadList();
  }, [visible]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (roleGroup === 'hr' && !['hr', 'wfh_hr'].includes(e.role)) return false;
      if (roleGroup === 'it' && e.role !== 'it_team') return false;
      if (roleGroup === 'tl' && e.role !== 'team_leader') return false;
      if (roleGroup === 'managers' && !['branch_manager', 'hr_manager', 'branch_operation_manager', 'branch_admin'].includes(e.role)) return false;
      if (roleGroup === 'ops' && !['branch_operation_manager', 'branch_admin', 'security'].includes(e.role)) return false;
      if (q) {
        return (
          String(e.name || '').toLowerCase().includes(q) ||
          String(e.referralCode || '').toLowerCase().includes(q) ||
          String(e.branch || '').toLowerCase().includes(q) ||
          String(e.designation || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [employees, roleGroup, search]);

  if (!visible) return null;

  const enabledCount = Object.values(draftMap).filter(Boolean).length;

  const toggleOne = (hrId) => {
    setDraftMap((prev) => ({ ...prev, [hrId]: !prev[hrId] }));
  };

  const setFilteredValue = (val) => {
    setDraftMap((prev) => {
      const next = { ...prev };
      filtered.forEach((e) => {
        next[e.hrId] = val;
      });
      return next;
    });
  };

  const enableWithPastLogs = () => {
    setDraftMap((prev) => {
      const next = { ...prev };
      employees.forEach((e) => {
        if (e.logsCount > 0) next[e.hrId] = true;
      });
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updates = employees.map((e) => ({
        hrId: e.hrId,
        canAccessAttendance: Boolean(draftMap[e.hrId]),
      }));
      await apiClient.put('/api/hr-ops/attendance/access', { updates });
      Alert.alert('Saved ✅', `Attendance access enabled for ${enabledCount} employee(s).`);
      if (onSaved) await onSaved();
      onClose();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || err?.message || 'Failed to save attendance access');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>⚙️ Attendance Access ({enabledCount}/{employees.length})</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.topControls}>
            <Text style={styles.sub}>
              Select which employees appear in the Attendance sheet &amp; can Check In.
            </Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Search name, code, branch..."
              placeholderTextColor="#94a3b8"
              value={search}
              onChangeText={setSearch}
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {ROLE_GROUPS.map((rg) => (
                  <TouchableOpacity
                    key={rg.id}
                    onPress={() => setRoleGroup(rg.id)}
                    style={[styles.pill, roleGroup === rg.id && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, roleGroup === rg.id && { color: '#fff' }]}>{rg.lbl}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              <TouchableOpacity onPress={enableWithPastLogs} style={[styles.quickBtn, { backgroundColor: '#f0fdf4', borderColor: '#86efac' }]}>
                <Text style={[styles.quickBtnText, { color: '#15803d' }]}>⚡ Enable Past Logs</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setFilteredValue(true)} style={[styles.quickBtn, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}>
                <Text style={[styles.quickBtnText, { color: '#1d4ed8' }]}>✓ All ({filtered.length})</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setFilteredValue(false)} style={[styles.quickBtn, { backgroundColor: '#fef2f2', borderColor: '#fecaca' }]}>
                <Text style={[styles.quickBtnText, { color: '#b91c1c' }]}>✕ Clear</Text>
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ padding: 12, gap: 8 }}>
            {loading ? (
              <ActivityIndicator size="large" color="#2563eb" style={{ marginVertical: 24 }} />
            ) : filtered.length === 0 ? (
              <Text style={styles.empty}>No matching employees found.</Text>
            ) : (
              filtered.map((emp) => {
                const enabled = Boolean(draftMap[emp.hrId]);
                return (
                  <TouchableOpacity
                    key={emp.hrId}
                    onPress={() => toggleOne(emp.hrId)}
                    activeOpacity={0.75}
                    style={[styles.empRow, enabled && styles.empRowActive]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.empName}>
                        {emp.name} {emp.referralCode ? `(${emp.referralCode})` : ''}
                      </Text>
                      <Text style={styles.empMeta}>
                        {emp.designation} • {emp.branch || 'N/A'} {emp.logsCount > 0 ? `• ${emp.logsCount} logs` : ''}
                      </Text>
                    </View>
                    <View style={[styles.toggleBadge, enabled ? styles.toggleOn : styles.toggleOff]}>
                      <Text style={[styles.toggleText, enabled && { color: '#fff' }]}>
                        {enabled ? '✓ ON' : 'OFF'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={saving} onPress={handleSave} style={styles.saveBtn}>
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.saveText}>✅ Save ({enabledCount})</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.72)', justifyContent: 'center', padding: 14 },
  card: { backgroundColor: '#fff', borderRadius: 18, maxHeight: '90%', overflow: 'hidden' },
  header: { backgroundColor: '#0f172a', padding: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { color: '#fff', fontWeight: '900', fontSize: 14.5, flex: 1 },
  closeBtn: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  closeText: { color: '#fff', fontWeight: '900', fontSize: 14 },
  topControls: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', gap: 8 },
  sub: { fontSize: 11.5, color: '#475569', fontWeight: '600' },
  searchInput: { backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, color: '#0f172a' },
  pill: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1' },
  pillActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  pillText: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  quickBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  quickBtnText: { fontSize: 11, fontWeight: '800' },
  empty: { textAlign: 'center', color: '#94a3b8', padding: 20, fontWeight: '600' },
  empRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, borderRadius: 12, borderWidth: 1.5, borderColor: '#e2e8f0', backgroundColor: '#fff', gap: 8 },
  empRowActive: { borderColor: '#22c55e', backgroundColor: '#f0fdf4' },
  empName: { fontSize: 13, fontWeight: '800', color: '#0f172a' },
  empMeta: { fontSize: 11, color: '#64748b', fontWeight: '600', marginTop: 2 },
  toggleBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  toggleOn: { backgroundColor: '#16a34a' },
  toggleOff: { backgroundColor: '#e2e8f0' },
  toggleText: { fontSize: 11, fontWeight: '900', color: '#475569' },
  footer: { flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  cancelBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, backgroundColor: '#f1f5f9', alignItems: 'center' },
  cancelText: { fontWeight: '700', color: '#334155', fontSize: 13 },
  saveBtn: { flex: 2, paddingVertical: 11, borderRadius: 10, backgroundColor: '#2563eb', alignItems: 'center' },
  saveText: { fontWeight: '900', color: '#fff', fontSize: 13.5 },
});
