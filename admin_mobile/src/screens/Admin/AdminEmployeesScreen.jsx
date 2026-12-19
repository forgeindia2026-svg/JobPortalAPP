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

export const EMPLOYEE_ROLES = [
  { id: 'hr', label: 'HR', icon: '👤', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe', defaultDesig: 'HR Executive' },
  { id: 'wfh_hr', label: 'WFH HR', icon: '🏠', color: '#0d9488', bg: '#f0fdfa', border: '#99f6e4', defaultDesig: 'WFH HR Executive' },
  { id: 'it_team', label: 'IT', icon: '💻', color: '#7c3aed', bg: '#f5f3ff', border: '#ddd6fe', defaultDesig: 'Software Developer' },
  { id: 'branch_manager', label: 'Branch Manager', icon: '👔', color: '#b45309', bg: '#fef3c7', border: '#fde68a', defaultDesig: 'Branch Manager' },
  { id: 'branch_operation_manager', label: 'Branch Operation Manager', icon: '⚙️', color: '#4338ca', bg: '#eef2ff', border: '#c7d2fe', defaultDesig: 'Branch Operation Manager' },
  { id: 'branch_admin', label: 'Branch Admin', icon: '🏢', color: '#047857', bg: '#ecfdf5', border: '#a7f3d0', defaultDesig: 'Branch Admin' },
  { id: 'security', label: 'Security', icon: '🛡️', color: '#334155', bg: '#f1f5f9', border: '#cbd5e1', defaultDesig: 'Security Officer' },
  { id: 'hr_manager', label: 'HR Manager', icon: '👑', color: '#be185d', bg: '#fdf2f8', border: '#fbcfe8', defaultDesig: 'HR Manager' },
  { id: 'team_leader', label: 'Team Leader', icon: '⭐', color: '#0284c7', bg: '#e0f2fe', border: '#bae6fd', defaultDesig: 'Team Leader' },
];

const BRANCH_SUGGESTIONS = ['Krishnagiri', 'Bengaluru', 'Tirupattur', 'Chennai', 'Work From Home'];

const getRoleMeta = (roleId) =>
  EMPLOYEE_ROLES.find((r) => r.id === String(roleId || '').toLowerCase().trim()) || {
    id: roleId,
    label: roleId || 'Employee',
    icon: '👤',
    color: '#475569',
    bg: '#f8fafc',
    border: '#cbd5e1',
    defaultDesig: 'Employee',
  };

export default function AdminEmployeesScreen() {
  const [employees, setEmployees] = useState([]);
  const [summary, setSummary] = useState({ total: 0, byBranch: {}, byRole: {} });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [branchFilter, setBranchFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [editingEmp, setEditingEmp] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    password: '',
    role: 'hr',
    branch: 'Krishnagiri',
    customBranch: '',
    designation: 'HR Executive',
    baseSalary: '',
    hrPayType: 'training',
    canAccessAttendance: false,
  });

  const loadEmployees = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/users/employees');
      const data = res?.data || {};
      setEmployees(Array.isArray(data.employees) ? data.employees : []);
      setSummary(data.summary || { total: 0, byBranch: {}, byRole: {} });
    } catch (err) {
      console.log('Load employees error:', err?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadEmployees();
  }, [loadEmployees]);

  const branchEntries = useMemo(() => {
    return Object.entries(summary.byBranch || {}).sort((a, b) => b[1] - a[1]);
  }, [summary]);

  const availableBranches = useMemo(() => {
    const set = new Set([...BRANCH_SUGGESTIONS, ...Object.keys(summary.byBranch || {})]);
    return Array.from(set).filter(Boolean);
  }, [summary]);

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (branchFilter !== 'all' && String(emp.branch || '').toLowerCase() !== branchFilter.toLowerCase()) {
        return false;
      }
      if (roleFilter !== 'all' && String(emp.role || '').toLowerCase() !== roleFilter.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const hit =
          String(emp.name || '').toLowerCase().includes(q) ||
          String(emp.email || '').toLowerCase().includes(q) ||
          String(emp.mobile || '').toLowerCase().includes(q) ||
          String(emp.referralCode || '').toLowerCase().includes(q) ||
          String(emp.branch || '').toLowerCase().includes(q) ||
          String(emp.designation || '').toLowerCase().includes(q) ||
          getRoleMeta(emp.role).label.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [employees, branchFilter, roleFilter, searchQuery]);

  const openAddModal = () => {
    const defRole = roleFilter !== 'all' ? roleFilter : 'hr';
    setEditingEmp(null);
    setForm({
      name: '',
      email: '',
      mobile: '',
      password: '',
      role: defRole,
      branch: branchFilter !== 'all' ? branchFilter : 'Krishnagiri',
      customBranch: '',
      designation: getRoleMeta(defRole).defaultDesig,
      baseSalary: '',
      hrPayType: 'training',
      canAccessAttendance: false,
    });
    setModalVisible(true);
  };

  const openEditModal = (emp) => {
    const knownBranch = availableBranches.find(
      (b) => b.toLowerCase() === String(emp.branch || '').toLowerCase()
    );
    setEditingEmp(emp);
    setForm({
      name: emp.name || '',
      email: emp.email || '',
      mobile: emp.mobile || '',
      password: '',
      role: emp.role || 'hr',
      branch: knownBranch || '__CUSTOM__',
      customBranch: knownBranch ? '' : (emp.branch || ''),
      designation: emp.designation || getRoleMeta(emp.role).defaultDesig,
      baseSalary: emp.baseSalary ? String(emp.baseSalary) : '',
      hrPayType: emp.hrPayType === 'salary' ? 'salary' : 'training',
      canAccessAttendance: Boolean(emp.canAccessAttendance),
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    const resolvedBranch = form.branch === '__CUSTOM__' ? form.customBranch.trim() : form.branch;
    if (!form.name.trim() || !form.email.trim()) {
      Alert.alert('Required', 'Please enter Employee Name and Email.');
      return;
    }
    if (!editingEmp && !form.password.trim()) {
      Alert.alert('Required', 'Password is required for a new employee.');
      return;
    }
    if (!resolvedBranch) {
      Alert.alert('Required', 'Please select or enter a Branch.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        mobile: form.mobile.trim(),
        role: form.role,
        branch: resolvedBranch,
        designation: form.designation.trim() || getRoleMeta(form.role).defaultDesig,
        baseSalary: Number(form.baseSalary) || 0,
        hrPayType: ['hr', 'wfh_hr'].includes(form.role) ? form.hrPayType : 'salary',
        canAccessAttendance: Boolean(form.canAccessAttendance),
      };
      if (form.password.trim()) payload.password = form.password.trim();

      if (editingEmp) {
        await apiClient.put(`/api/users/employees/${editingEmp.id}`, payload);
      } else {
        await apiClient.post('/api/users/employees', payload);
      }
      setModalVisible(false);
      Alert.alert('Success', editingEmp ? 'Employee updated.' : 'Employee added successfully.');
      await loadEmployees();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || err?.message || 'Failed to save employee');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (emp) => {
    Alert.alert(
      'Delete Employee',
      `Remove "${emp.name}" (${getRoleMeta(emp.role).label})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await apiClient.delete(`/api/users/employees/${emp.id}`);
              await loadEmployees();
            } catch (err) {
              Alert.alert('Error', err?.response?.data?.error || 'Failed to delete employee');
            }
          },
        },
      ]
    );
  };

  const handleToggleAttendanceAccess = async (emp) => {
    const nextVal = !emp.canAccessAttendance;
    try {
      await apiClient.put(`/api/users/employees/${emp.id}`, { canAccessAttendance: nextVal });
      setEmployees((prev) => prev.map((e) => (e.id === emp.id ? { ...e, canAccessAttendance: nextVal } : e)));
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || err?.message || 'Failed to toggle attendance access');
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>👥 Employees ({summary.total})</Text>
          <Text style={styles.headerSub}>All staff by branch &amp; role</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={openAddModal} activeOpacity={0.85}>
          <Text style={styles.addBtnText}>+ Add Employee</Text>
        </TouchableOpacity>
      </View>

      {/* Branch Count Pills */}
      <View style={styles.filterStrip}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
          <TouchableOpacity
            onPress={() => setBranchFilter('all')}
            style={[styles.branchPill, branchFilter === 'all' && styles.branchPillActive]}
          >
            <Text style={[styles.branchPillText, branchFilter === 'all' && styles.branchPillTextActive]}>
              🌐 All Branches ({summary.total})
            </Text>
          </TouchableOpacity>
          {branchEntries.map(([bName, bCount]) => {
            const active = branchFilter.toLowerCase() === bName.toLowerCase();
            return (
              <TouchableOpacity
                key={bName}
                onPress={() => setBranchFilter(bName)}
                style={[styles.branchPill, active && styles.branchPillActiveBlue]}
              >
                <Text style={[styles.branchPillText, active && { color: '#1d4ed8', fontWeight: '800' }]}>
                  📍 {bName} ({bCount})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Role Filter Pills */}
      <View style={styles.filterStrip}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillRow}>
          <TouchableOpacity
            onPress={() => setRoleFilter('all')}
            style={[styles.rolePill, roleFilter === 'all' && styles.rolePillActive]}
          >
            <Text style={[styles.rolePillText, roleFilter === 'all' && styles.rolePillTextActive]}>
              All Roles ({summary.total})
            </Text>
          </TouchableOpacity>
          {EMPLOYEE_ROLES.map((rm) => {
            const active = roleFilter === rm.id;
            const cnt = summary.byRole?.[rm.id] || 0;
            return (
              <TouchableOpacity
                key={rm.id}
                onPress={() => setRoleFilter(rm.id)}
                style={[
                  styles.rolePill,
                  active && { backgroundColor: rm.bg, borderColor: rm.color },
                ]}
              >
                <Text style={[styles.rolePillText, active && { color: rm.color, fontWeight: '800' }]}>
                  {rm.icon} {rm.label} ({cnt})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Search Box */}
      <View style={styles.searchWrap}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search name, code, phone, email, branch, role..."
          placeholderTextColor="#94a3b8"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Loading employees directory...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563eb']} />}
        >
          {filteredEmployees.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={{ fontSize: 32, marginBottom: 6 }}>👥</Text>
              <Text style={styles.emptyTitle}>No Employees Found</Text>
              <Text style={styles.emptySub}>Try another branch/role filter or tap &quot;+ Add Employee&quot;.</Text>
            </View>
          ) : (
            filteredEmployees.map((emp, idx) => {
              const rm = getRoleMeta(emp.role);
              return (
                <View key={emp.id || idx} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.empName}>#{idx + 1} • {emp.name}</Text>
                      <Text style={styles.empCode}>{emp.referralCode || emp.id}</Text>
                    </View>
                    <View style={[styles.roleBadge, { backgroundColor: rm.bg, borderColor: rm.border }]}>
                      <Text style={[styles.roleBadgeText, { color: rm.color }]}>
                        {rm.icon} {rm.label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <Text style={styles.branchTag}>📍 {emp.branch || 'Krishnagiri'}</Text>
                    {emp.designation && emp.designation !== rm.label ? (
                      <Text style={styles.desigText}>{emp.designation}</Text>
                    ) : null}
                  </View>

                  <Text style={styles.contactText}>📧 {emp.email}</Text>
                  {emp.mobile ? <Text style={styles.contactText}>📱 {emp.mobile}</Text> : null}

                  <View style={styles.cardFooter}>
                    <View>
                      <Text style={styles.salaryText}>
                        Salary: ₹{(Number(emp.baseSalary) || 0).toLocaleString('en-IN')}
                      </Text>
                      {['hr', 'wfh_hr'].includes(emp.role) ? (
                        <Text style={styles.payModeText}>
                          {emp.hrPayType === 'salary' ? '💰 Salary HR' : '🎓 Training HR'}
                        </Text>
                      ) : null}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      <TouchableOpacity
                        style={[
                          styles.editBtn,
                          emp.canAccessAttendance
                            ? { backgroundColor: '#dcfce7', borderColor: '#86efac' }
                            : { backgroundColor: '#f8fafc', borderColor: '#cbd5e1' },
                        ]}
                        onPress={() => handleToggleAttendanceAccess(emp)}
                      >
                        <Text style={[styles.editBtnText, emp.canAccessAttendance ? { color: '#15803d' } : { color: '#64748b' }]}>
                          {emp.canAccessAttendance ? '📅 Att ✓' : '📅 Att Off'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.editBtn} onPress={() => openEditModal(emp)}>
                        <Text style={styles.editBtnText}>✏️ Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.delBtn} onPress={() => handleDelete(emp)}>
                        <Text style={styles.delBtnText}>🗑️</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Add / Edit Employee Modal */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingEmp ? `Edit ${editingEmp.name}` : 'Add New Employee'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>Select Role *</Text>
              <View style={styles.roleGrid}>
                {EMPLOYEE_ROLES.map((rm) => {
                  const selected = form.role === rm.id;
                  return (
                    <TouchableOpacity
                      key={rm.id}
                      onPress={() =>
                        setForm((p) => ({
                          ...p,
                          role: rm.id,
                          designation: rm.defaultDesig,
                          branch: rm.id === 'wfh_hr' ? 'Work From Home' : (p.branch === 'Work From Home' ? 'Krishnagiri' : p.branch),
                        }))
                      }
                      style={[
                        styles.roleChoice,
                        selected && { backgroundColor: rm.bg, borderColor: rm.color },
                      ]}
                    >
                      <Text style={[styles.roleChoiceText, selected && { color: rm.color, fontWeight: '800' }]}>
                        {rm.icon} {rm.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Full Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Employee full name"
                value={form.name}
                onChangeText={(t) => setForm((p) => ({ ...p, name: t }))}
              />

              <Text style={styles.fieldLabel}>Mobile Number</Text>
              <TextInput
                style={styles.input}
                placeholder="10-digit mobile"
                keyboardType="phone-pad"
                value={form.mobile}
                onChangeText={(t) => setForm((p) => ({ ...p, mobile: t }))}
              />

              <Text style={styles.fieldLabel}>Email Address *</Text>
              <TextInput
                style={styles.input}
                placeholder="name@forgeindiaconnect.in"
                keyboardType="email-address"
                autoCapitalize="none"
                value={form.email}
                onChangeText={(t) => setForm((p) => ({ ...p, email: t }))}
              />

              <Text style={styles.fieldLabel}>{editingEmp ? 'New Password (optional)' : 'Password *'}</Text>
              <TextInput
                style={styles.input}
                placeholder={editingEmp ? 'Leave blank to keep existing' : 'Enter login password'}
                secureTextEntry
                value={form.password}
                onChangeText={(t) => setForm((p) => ({ ...p, password: t }))}
              />

              <Text style={styles.fieldLabel}>Branch *</Text>
              <View style={styles.roleGrid}>
                {availableBranches.map((b) => {
                  const active = form.branch === b;
                  return (
                    <TouchableOpacity
                      key={b}
                      onPress={() => setForm((p) => ({ ...p, branch: b }))}
                      style={[styles.roleChoice, active && { backgroundColor: '#eff6ff', borderColor: '#2563eb' }]}
                    >
                      <Text style={[styles.roleChoiceText, active && { color: '#1d4ed8', fontWeight: '800' }]}>
                        📍 {b}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  onPress={() => setForm((p) => ({ ...p, branch: '__CUSTOM__' }))}
                  style={[styles.roleChoice, form.branch === '__CUSTOM__' && { backgroundColor: '#eff6ff', borderColor: '#2563eb' }]}
                >
                  <Text style={[styles.roleChoiceText, form.branch === '__CUSTOM__' && { color: '#1d4ed8', fontWeight: '800' }]}>
                    + Other
                  </Text>
                </TouchableOpacity>
              </View>

              {form.branch === '__CUSTOM__' && (
                <TextInput
                  style={styles.input}
                  placeholder="Enter branch name"
                  value={form.customBranch}
                  onChangeText={(t) => setForm((p) => ({ ...p, customBranch: t }))}
                />
              )}

              <Text style={styles.fieldLabel}>Designation</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Full Stack Developer"
                value={form.designation}
                onChangeText={(t) => setForm((p) => ({ ...p, designation: t }))}
              />

              <Text style={styles.fieldLabel}>Monthly Base Salary (₹)</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                keyboardType="numeric"
                value={form.baseSalary}
                onChangeText={(t) => setForm((p) => ({ ...p, baseSalary: t }))}
              />

              {['hr', 'wfh_hr'].includes(form.role) && (
                <>
                  <Text style={styles.fieldLabel}>HR Pay Mode</Text>
                  <View style={styles.roleGrid}>
                    {[
                      { id: 'training', label: '🎓 Training HR' },
                      { id: 'salary', label: '💰 Salary HR' },
                    ].map((pm) => {
                      const active = form.hrPayType === pm.id;
                      return (
                        <TouchableOpacity
                          key={pm.id}
                          onPress={() => setForm((p) => ({ ...p, hrPayType: pm.id }))}
                          style={[styles.roleChoice, active && { backgroundColor: '#ecfdf5', borderColor: '#059669' }]}
                        >
                          <Text style={[styles.roleChoiceText, active && { color: '#047857', fontWeight: '800' }]}>
                            {pm.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}

              <TouchableOpacity
                onPress={() => setForm((p) => ({ ...p, canAccessAttendance: !p.canAccessAttendance }))}
                style={[
                  styles.roleChoice,
                  {
                    marginTop: 12,
                    paddingVertical: 10,
                    backgroundColor: form.canAccessAttendance ? '#f0fdf4' : '#f8fafc',
                    borderColor: form.canAccessAttendance ? '#22c55e' : '#cbd5e1',
                  },
                ]}
              >
                <Text style={[styles.roleChoiceText, { fontWeight: '800', color: form.canAccessAttendance ? '#15803d' : '#475569' }]}>
                  {form.canAccessAttendance ? '✅ Attendance Access Granted (Show in Attendance)' : '⬜ Grant Attendance Access (OFF)'}
                </Text>
              </TouchableOpacity>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                  <Text style={styles.saveBtnText}>
                    {saving ? 'Saving...' : editingEmp ? 'Save Changes' : 'Add Employee'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10,
  },
  headerTitle: { fontSize: 18, fontWeight: '900', color: '#0f172a' },
  headerSub: { fontSize: 11.5, color: '#64748b', marginTop: 1 },
  addBtn: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 12.5 },
  filterStrip: { backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  pillRow: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 8, gap: 7 },
  branchPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  branchPillActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  branchPillActiveBlue: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  branchPillText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  branchPillTextActive: { color: '#fff' },
  rolePill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  rolePillActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  rolePillText: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  rolePillTextActive: { color: '#fff' },
  searchWrap: { backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 10, color: '#64748b', fontSize: 13 },
  listContent: { padding: 12, paddingBottom: 32 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 14, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0' },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 12.5, color: '#64748b', textAlign: 'center', marginTop: 4 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  empName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  empCode: { fontSize: 12, fontWeight: '700', color: '#2563eb', marginTop: 1 },
  roleBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  roleBadgeText: { fontSize: 11, fontWeight: '800' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 4 },
  branchTag: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  desigText: { fontSize: 12, color: '#64748b', fontWeight: '600' },
  contactText: { fontSize: 12, color: '#475569', marginTop: 2 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  salaryText: { fontSize: 13.5, fontWeight: '800', color: '#047857' },
  payModeText: { fontSize: 11, color: '#64748b', fontWeight: '600' },
  editBtn: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  editBtnText: { fontSize: 12, fontWeight: '700', color: '#1d4ed8' },
  delBtn: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  delBtnText: { fontSize: 12 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    padding: 18,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  modalTitle: { fontSize: 17, fontWeight: '900', color: '#0f172a' },
  modalClose: { fontSize: 20, color: '#64748b', fontWeight: '700', padding: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '800', color: '#334155', marginTop: 10, marginBottom: 5 },
  input: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0f172a',
  },
  roleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  roleChoice: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  roleChoiceText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 18, marginBottom: 14 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
  },
  cancelBtnText: { fontWeight: '700', color: '#475569' },
  saveBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#2563eb',
    alignItems: 'center',
  },
  saveBtnText: { fontWeight: '800', color: '#fff', fontSize: 14 },
});
