import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Linking,
  Alert,
} from 'react-native';
import apiClient from '../../services/api';

const PROJECT_STATUSES = [
  'Planning',
  'In Progress',
  'Testing',
  'Pending Review',
  'Completed',
  'Live',
  'On Hold',
];

const PROJECT_LEVEL_PRESETS = [
  'Planning',
  'Design',
  'Development',
  'Testing & QA',
  'UAT / Review',
  'Production / Live',
];

const formatLevelLabel = (val = '') =>
  String(val || '').replace(/^Level\s*\d+\s*[-:]\s*/i, '').trim() || 'Development';

const BRANCH_OPTIONS = [
  'All Branches',
  'Krishnagiri',
  'Bengaluru',
  'Tirupattur',
  'Work From Home',
];

const EMPTY_LINK = (linkType = 'website') => ({
  id: `lnk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  linkType,
  label: '',
  url: '',
  loginId: '',
  password: '',
});

const getStatusStyle = (status = '') => {
  const s = String(status).toLowerCase();
  if (s === 'live' || s === 'completed') return { bg: '#DCFCE7', text: '#15803D' };
  if (s === 'testing' || s === 'pending review') return { bg: '#FEF3C7', text: '#B45309' };
  if (s === 'on hold') return { bg: '#FEE2E2', text: '#B91C1C' };
  return { bg: '#DBEAFE', text: '#1D4ED8' };
};

const getApprovalStyle = (status = 'Pending') => {
  if (status === 'Approved') return { bg: '#DCFCE7', text: '#15803D', label: '✅ BM Approved' };
  if (status === 'Rejected') return { bg: '#FEE2E2', text: '#B91C1C', label: '❌ Changes Requested' };
  return { bg: '#FEF3C7', text: '#B45309', label: '⏳ Pending BM Approval' };
};

const getLinkTypeMeta = (linkType = 'website') => {
  const t = String(linkType || 'website').toLowerCase();
  if (t === 'app') return { label: '📱 App Link', bg: '#F3E8FF', text: '#7E22CE' };
  if (t === 'apk') return { label: '📦 APK Link', bg: '#DCFCE7', text: '#047857' };
  return { label: '🌐 Website Link', bg: '#DBEAFE', text: '#1D4ED8' };
};

export default function ProjectsManagerScreen({ currentUser = {}, userRole = 'admin', lockedBranch = '' }) {
  const isBranchManager = userRole === 'branch_manager' || currentUser?.role === 'branch_manager';
  const isAdmin = !isBranchManager;

  const [projects, setProjects] = useState([]);
  const [itMembers, setItMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('all');

  // Add / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingProj, setEditingProj] = useState(null);
  const [saving, setSaving] = useState(false);
  const [devInput, setDevInput] = useState('');
  const [form, setForm] = useState({
    projectName: '',
    description: '',
    branch: lockedBranch || 'All Branches',
    status: 'In Progress',
    level: 'Development',
    developers: [],
    links: [EMPTY_LINK('website')],
    apkLink: '',
  });

  // Inline Expanded Details Panel + Revealed Passwords
  const [expandedDetailsIds, setExpandedDetailsIds] = useState({});
  const [revealedPws, setRevealedPws] = useState({});

  // Status / Level Update Modal
  const [statusProj, setStatusProj] = useState(null);
  const [statusForm, setStatusForm] = useState({ status: 'In Progress', level: '', note: '' });
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // BM Approval Modal
  const [approvalProj, setApprovalProj] = useState(null);
  const [approvalForm, setApprovalForm] = useState({
    bmApprovalStatus: 'Approved',
    bmApprovalNote: '',
    status: 'In Progress',
    level: 'Development',
  });
  const [savingApproval, setSavingApproval] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const qs = lockedBranch ? `?branch=${encodeURIComponent(lockedBranch)}` : '';
      const [projRes, memRes] = await Promise.all([
        apiClient.get(`/api/projects${qs}`).catch(() => ({ data: [] })),
        apiClient.get('/api/it-team/members').catch(() => ({ data: [] })),
      ]);
      setProjects(Array.isArray(projRes?.data) ? projRes.data : []);
      setItMembers(Array.isArray(memRes?.data) ? memRes.data : []);
    } catch {
      setProjects([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [lockedBranch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProjects = useMemo(() => {
    const q = search.toLowerCase().trim();
    return (projects || []).filter((p) => {
      if (approvalFilter !== 'all' && (p.bmApprovalStatus || 'Pending') !== approvalFilter) {
        return false;
      }
      if (!q) return true;
      const inName = String(p.projectName || '').toLowerCase().includes(q);
      const inDevs = (p.developers || []).some((d) => String(d).toLowerCase().includes(q));
      const inLinks = (p.links || []).some(
        (l) => String(l.url || '').toLowerCase().includes(q) || String(l.label || '').toLowerCase().includes(q)
      );
      return inName || inDevs || inLinks;
    });
  }, [projects, search, approvalFilter]);

  const openAddModal = () => {
    setEditingProj(null);
    setDevInput('');
    setForm({
      projectName: '',
      description: '',
      branch: lockedBranch || 'All Branches',
      status: 'In Progress',
      level: 'Development',
      developers: [],
      links: [EMPTY_LINK('website')],
      apkLink: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (proj) => {
    setEditingProj(proj);
    setDevInput('');
    setForm({
      projectName: proj.projectName || '',
      description: proj.description || '',
      branch: proj.branch || lockedBranch || 'All Branches',
      status: proj.status || 'In Progress',
      level: formatLevelLabel(proj.level),
      developers: Array.isArray(proj.developers) ? [...proj.developers] : [],
      links: Array.isArray(proj.links) && proj.links.length > 0
        ? proj.links.map((l) => ({ ...EMPTY_LINK(), ...l }))
        : [EMPTY_LINK('website')],
      apkLink: proj.apkLink || '',
    });
    setFormOpen(true);
  };

  const addDeveloper = (raw) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    if (!form.developers.some((d) => d.toLowerCase() === clean.toLowerCase())) {
      setForm((prev) => ({ ...prev, developers: [...prev.developers, clean] }));
    }
    setDevInput('');
  };

  const handleSaveProject = async () => {
    if (!form.projectName.trim()) {
      Alert.alert('Required', 'Please enter a Project Name.');
      return;
    }
    const extraDev = devInput.trim();
    const devs = extraDev && !form.developers.includes(extraDev)
      ? [...form.developers, extraDev]
      : form.developers;
    const cleanLinks = (form.links || []).filter((l) => String(l.url || '').trim());

    setSaving(true);
    try {
      const payload = {
        projectName: form.projectName.trim(),
        description: form.description.trim(),
        branch: form.branch || 'All Branches',
        developers: devs,
        links: cleanLinks,
        apkLink: form.apkLink.trim(),
        status: form.status,
        level: formatLevelLabel(form.level),
        createdByName: currentUser?.name || 'Admin',
        createdByRole: userRole || currentUser?.role || 'admin',
        updatedByName: currentUser?.name || 'Admin',
        updatedByRole: userRole || currentUser?.role || 'admin',
      };
      if (editingProj) {
        await apiClient.put(`/api/projects/${encodeURIComponent(editingProj.id)}`, payload);
      } else {
        await apiClient.post('/api/projects', payload);
      }
      setFormOpen(false);
      loadData();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || 'Failed to save project');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStatusLevel = async () => {
    if (!statusProj) return;
    setUpdatingStatus(true);
    try {
      const res = await apiClient.put(`/api/projects/${encodeURIComponent(statusProj.id)}/status-level`, {
        status: statusForm.status,
        level: statusForm.level.trim() || statusProj.level,
        note: statusForm.note.trim(),
        updatedByName: currentUser?.name || 'Manager',
        updatedByRole: userRole || currentUser?.role || 'branch_manager',
      });
      setStatusProj(null);
      loadData();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || 'Update failed');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSaveApproval = async () => {
    if (!approvalProj) return;
    setSavingApproval(true);
    try {
      const res = await apiClient.put(`/api/projects/${encodeURIComponent(approvalProj.id)}/bm-approval`, {
        bmApprovalStatus: approvalForm.bmApprovalStatus,
        bmApprovalNote: approvalForm.bmApprovalNote.trim(),
        status: approvalForm.status,
        level: approvalForm.level.trim(),
        approvedByName: currentUser?.name || 'Branch Manager',
        approvedByRole: userRole || currentUser?.role || 'branch_manager',
      });
      setApprovalProj(null);
      loadData();
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || 'Failed to update approval');
    } finally {
      setSavingApproval(false);
    }
  };

  const handleDelete = (proj) => {
    Alert.alert('Delete Project', `Delete "${proj.projectName}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/api/projects/${encodeURIComponent(proj.id)}`);
            loadData();
          } catch {}
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
      >
        {/* Top Banner */}
        <View style={styles.headerCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>🚀 Projects Management</Text>
            <Text style={styles.headerSub}>
              Links (Website / App / APK), Logins, Developers, Levels & BM Approvals
            </Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={openAddModal}>
            <Text style={styles.addBtnText}>+ Add Project</Text>
          </TouchableOpacity>
        </View>

        {/* Search & Filter */}
        <View style={styles.filterCard}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search project name, developer, link..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            {[
              { id: 'all', label: `All (${projects.length})` },
              { id: 'Pending', label: `⏳ Pending (${projects.filter((p) => !p.bmApprovalStatus || p.bmApprovalStatus === 'Pending').length})` },
              { id: 'Approved', label: `✅ Approved (${projects.filter((p) => p.bmApprovalStatus === 'Approved').length})` },
              { id: 'Rejected', label: `❌ Changes (${projects.filter((p) => p.bmApprovalStatus === 'Rejected').length})` },
            ].map((chip) => (
              <TouchableOpacity
                key={chip.id}
                onPress={() => setApprovalFilter(chip.id)}
                style={[styles.filterChip, approvalFilter === chip.id && styles.filterChipActive]}
              >
                <Text style={[styles.filterChipText, approvalFilter === chip.id && styles.filterChipTextActive]}>
                  {chip.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 30 }} />
        ) : filteredProjects.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 32, marginBottom: 6 }}>🚀</Text>
            <Text style={styles.emptyTitle}>No Projects Found</Text>
            <Text style={styles.emptySub}>Tap + Add Project to add project links, APK, logins & developers.</Text>
          </View>
        ) : (
          filteredProjects.map((proj, projIdx) => {
            const st = getStatusStyle(proj.status);
            const ab = getApprovalStyle(proj.bmApprovalStatus);
            const links = Array.isArray(proj.links) ? proj.links : [];
            const devs = Array.isArray(proj.developers) ? proj.developers : [];
            const isExpanded = Boolean(expandedDetailsIds[proj.id]);

            return (
              <View key={proj.id} style={styles.projCard}>
                {/* 1) Title + Status Badge */}
                <View style={styles.rowBetween}>
                  <Text style={[styles.projTitle, { flex: 1, paddingRight: 8 }]}>
                    {projIdx + 1}) {proj.projectName}
                  </Text>
                  <View style={[styles.pill, { backgroundColor: st.bg }]}>
                    <Text style={[styles.pillText, { color: st.text }]}>{proj.status}</Text>
                  </View>
                </View>

                {/* 2) Clean Website / App / APK Links Box */}
                {links.map((lnk, idx) => {
                  const meta = getLinkTypeMeta(lnk.linkType);
                  return (
                    <View key={lnk.id || idx} style={{ marginTop: 10 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#334155', textAlign: 'center', marginBottom: 4 }}>
                        {meta.label.replace(/^[^\s]+\s/, '')}{lnk.label ? ` (${lnk.label})` : ''}
                      </Text>
                      <TouchableOpacity
                        style={styles.sketchUrlBox}
                        onPress={() => lnk.url && Linking.openURL(lnk.url)}
                      >
                        <Text style={{ flex: 1, fontSize: 12.5, color: '#1D4ED8', fontWeight: '600' }} numberOfLines={1}>
                          {lnk.url}
                        </Text>
                        <Text style={styles.openText}>Open ↗</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}

                {proj.apkLink ? (
                  <View style={{ marginTop: 10 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#047857', textAlign: 'center', marginBottom: 4 }}>
                      APK Link
                    </Text>
                    <TouchableOpacity
                      style={[styles.sketchUrlBox, { backgroundColor: '#ECFDF5', borderColor: '#6EE7B7' }]}
                      onPress={() => Linking.openURL(proj.apkLink)}
                    >
                      <Text style={{ flex: 1, fontSize: 12.5, color: '#047857', fontWeight: '700' }} numberOfLines={1}>
                        {proj.apkLink}
                      </Text>
                      <Text style={[styles.openText, { color: '#047857' }]}>Download ↓</Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                {/* 3) Branch Manager Notes */}
                <View style={{ marginTop: 12 }}>
                  <View style={styles.rowBetween}>
                    <Text style={{ fontSize: 12.5, fontWeight: '800', color: '#334155' }}>
                      Branch Manager Notes :-
                    </Text>
                    <View style={[styles.pill, { backgroundColor: ab.bg }]}>
                      <Text style={[styles.pillText, { color: ab.text }]}>{ab.label}</Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      paddingLeft: 10,
                      marginTop: 4,
                      fontSize: 13,
                      color: proj.bmApprovalNote ? '#0F172A' : '#64748B',
                      lineHeight: 18,
                      fontStyle: proj.bmApprovalNote ? 'normal' : 'italic',
                    }}
                  >
                    {proj.bmApprovalNote || 'Waiting for Branch Manager review note...'}
                  </Text>
                </View>

                {expandedDetailsIds[proj.id] && (
                  <View style={styles.inlineDetailsBox}>
                    <Text style={styles.devBoxTitle}>👨‍💻 Developed By</Text>
                    {devs.length > 0 ? (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                        {devs.map((d, idx) => (
                          <View key={idx} style={styles.devPill}>
                            <Text style={styles.devPillText}>👤 {d}</Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text style={{ fontSize: 11.5, color: '#64748B', marginBottom: 8 }}>No developer names added yet.</Text>
                    )}

                    <Text style={{ fontSize: 11.5, color: '#334155', fontWeight: '700', marginBottom: 6 }}>
                      📍 Branch: {proj.branch || 'All Branches'}  •  🎯 Level: {formatLevelLabel(proj.level)}
                    </Text>

                    {links.filter((l) => l.loginId || l.password).map((lnk, idx) => {
                      const pwKey = `mcard_${proj.id}_${lnk.id || idx}`;
                      const showPw = Boolean(revealedPws[pwKey]);
                      return (
                        <View key={lnk.id || idx} style={styles.credBox}>
                          <Text style={{ fontWeight: '800', fontSize: 11.5, color: '#0F172A', marginBottom: 2 }}>
                            🔐 {getLinkTypeMeta(lnk.linkType).label}{lnk.label ? ` (${lnk.label})` : ''}
                          </Text>
                          <Text selectable style={styles.credText}>Login ID: {lnk.loginId || '-'}</Text>
                          <View style={styles.rowBetween}>
                            <Text selectable style={styles.credText}>
                              Password: {lnk.password ? (showPw ? lnk.password : '••••••••') : '-'}
                            </Text>
                            {lnk.password ? (
                              <TouchableOpacity onPress={() => setRevealedPws((p) => ({ ...p, [pwKey]: !p[pwKey] }))}>
                                <Text style={{ color: '#2563EB', fontSize: 11.5, fontWeight: '800' }}>
                                  {showPw ? 'Hide' : 'Show'}
                                </Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}

                    {proj.description ? (
                      <Text style={{ fontSize: 12, color: '#334155', marginTop: 6 }}>
                        📝 {proj.description}
                      </Text>
                    ) : null}
                  </View>
                )}

                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: expandedDetailsIds[proj.id] ? '#1E3A8A' : '#0F172A' }]}
                    onPress={() => setExpandedDetailsIds((p) => ({ ...p, [proj.id]: !p[proj.id] }))}
                  >
                    <Text style={styles.actBtnText}>
                      👨‍💻 Details ({devs.length} Dev) {expandedDetailsIds[proj.id] ? '▲' : '▼'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actBtn, { backgroundColor: '#2563EB' }]}
                    onPress={() => {
                      setStatusProj(proj);
                      setStatusForm({ status: proj.status || 'In Progress', level: formatLevelLabel(proj.level), note: '' });
                    }}
                  >
                    <Text style={styles.actBtnText}>⚙️ Status/Level</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.actionRow}>
                  {isBranchManager ? (
                    <>
                      <TouchableOpacity
                        style={[styles.actBtn, { backgroundColor: '#10B981' }]}
                        onPress={() => {
                          setApprovalProj(proj);
                          setApprovalForm({
                            bmApprovalStatus: 'Approved',
                            bmApprovalNote: proj.bmApprovalNote || '',
                            status: proj.status || 'In Progress',
                            level: formatLevelLabel(proj.level),
                          });
                        }}
                      >
                        <Text style={styles.actBtnText}>✅ Approve</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actBtn, { backgroundColor: '#EF4444' }]}
                        onPress={() => {
                          setApprovalProj(proj);
                          setApprovalForm({
                            bmApprovalStatus: 'Rejected',
                            bmApprovalNote: proj.bmApprovalNote || '',
                            status: proj.status || 'In Progress',
                            level: formatLevelLabel(proj.level),
                          });
                        }}
                      >
                        <Text style={styles.actBtnText}>❌ Reject</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <TouchableOpacity
                      style={[styles.actBtn, { backgroundColor: '#059669' }]}
                      onPress={() => {
                        setApprovalProj(proj);
                        setApprovalForm({
                          bmApprovalStatus: proj.bmApprovalStatus || 'Approved',
                          bmApprovalNote: proj.bmApprovalNote || '',
                          status: proj.status || 'In Progress',
                          level: formatLevelLabel(proj.level),
                        });
                      }}
                    >
                      <Text style={styles.actBtnText}>🛡️ BM Approval</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity style={[styles.actBtn, { backgroundColor: '#475569' }]} onPress={() => openEditModal(proj)}>
                    <Text style={styles.actBtnText}>✏️ Edit</Text>
                  </TouchableOpacity>

                  {isAdmin && (
                    <TouchableOpacity style={[styles.actBtn, { backgroundColor: '#DC2626', flex: 0.45 }]} onPress={() => handleDelete(proj)}>
                      <Text style={styles.actBtnText}>🗑️</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ADD / EDIT MODAL */}
      <Modal visible={formOpen} transparent animationType="slide" onRequestClose={() => setFormOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingProj ? '✏️ Edit Project' : '🚀 Add Project'}</Text>
              <TouchableOpacity onPress={() => setFormOpen(false)}>
                <Text style={styles.closeX}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ padding: 14 }}>
              <Text style={styles.fieldLabel}>Project Name *</Text>
              <TextInput
                style={styles.input}
                value={form.projectName}
                onChangeText={(t) => setForm({ ...form, projectName: t })}
                placeholder="e.g. FIC RecruitPro"
              />

              <Text style={styles.fieldLabel}>Branch</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 10 }}>
                {BRANCH_OPTIONS.map((b) => (
                  <TouchableOpacity
                    key={b}
                    disabled={Boolean(lockedBranch)}
                    onPress={() => setForm({ ...form, branch: b })}
                    style={[styles.filterChip, form.branch === b && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, form.branch === b && styles.filterChipTextActive]}>{b}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.fieldLabel}>Project Level</Text>
              <TextInput
                style={styles.input}
                value={form.level}
                onChangeText={(t) => setForm({ ...form, level: t })}
                placeholder="Development"
              />

              <Text style={styles.fieldLabel}>Status</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 10 }}>
                {PROJECT_STATUSES.map((st) => (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setForm({ ...form, status: st })}
                    style={[styles.filterChip, form.status === st && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, form.status === st && styles.filterChipTextActive]}>{st}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.fieldLabel}>👨‍💻 Developed By (Developers Name)</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  value={devInput}
                  onChangeText={setDevInput}
                  placeholder="Developer name"
                />
                <TouchableOpacity style={styles.inlineAddBtn} onPress={() => addDeveloper(devInput)}>
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>+ Add</Text>
                </TouchableOpacity>
              </View>
              {itMembers.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 8 }}>
                  {itMembers.map((m) => (
                    <TouchableOpacity key={m.id || m.name} style={styles.quickChip} onPress={() => addDeveloper(m.name)}>
                      <Text style={{ fontSize: 11, color: '#334155', fontWeight: '700' }}>+ {m.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                {form.developers.map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={styles.devPill}
                    onPress={() => setForm((p) => ({ ...p, developers: p.developers.filter((x) => x !== d) }))}
                  >
                    <Text style={styles.devPillText}>{d} ✕</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.fieldLabel}>🔗 Links & Login Credentials (Website / App / APK)</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
                {['website', 'app', 'apk'].map((tp) => (
                  <TouchableOpacity
                    key={tp}
                    style={styles.quickChip}
                    onPress={() => setForm((p) => ({ ...p, links: [...p.links, EMPTY_LINK(tp)] }))}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#1D4ED8' }}>+ {tp.toUpperCase()} Link</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {form.links.map((lnk, idx) => (
                <View key={lnk.id || idx} style={styles.linkEditBox}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <View style={{ flexDirection: 'row', gap: 5 }}>
                      {['website', 'app', 'apk'].map((tp) => (
                        <TouchableOpacity
                          key={tp}
                          onPress={() => {
                            const next = [...form.links];
                            next[idx] = { ...next[idx], linkType: tp };
                            setForm({ ...form, links: next });
                          }}
                          style={[styles.miniTypeBtn, lnk.linkType === tp && { backgroundColor: '#2563EB' }]}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: '800', color: lnk.linkType === tp ? '#fff' : '#334155' }}>
                            {tp === 'website' ? '🌐 Website' : tp === 'app' ? '📱 App' : '📦 APK'}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    {form.links.length > 1 && (
                      <TouchableOpacity
                        onPress={() => setForm((p) => ({ ...p, links: p.links.filter((_, i) => i !== idx) }))}
                      >
                        <Text style={{ color: '#DC2626', fontSize: 11, fontWeight: '800' }}>Remove</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  <TextInput
                    style={styles.input}
                    placeholder="Label (e.g. Admin Web / Candidate App)"
                    value={lnk.label}
                    onChangeText={(t) => {
                      const next = [...form.links];
                      next[idx] = { ...next[idx], label: t };
                      setForm({ ...form, links: next });
                    }}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="https://..."
                    value={lnk.url}
                    onChangeText={(t) => {
                      const next = [...form.links];
                      next[idx] = { ...next[idx], url: t };
                      setForm({ ...form, links: next });
                    }}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Login ID / Email (Optional)"
                    value={lnk.loginId}
                    onChangeText={(t) => {
                      const next = [...form.links];
                      next[idx] = { ...next[idx], loginId: t };
                      setForm({ ...form, links: next });
                    }}
                  />
                  <TextInput
                    style={[styles.input, { marginBottom: 0 }]}
                    placeholder="Password (Optional)"
                    value={lnk.password}
                    onChangeText={(t) => {
                      const next = [...form.links];
                      next[idx] = { ...next[idx], password: t };
                      setForm({ ...form, links: next });
                    }}
                  />
                </View>
              ))}

              <Text style={styles.fieldLabel}>📦 Direct APK Download Link</Text>
              <TextInput
                style={styles.input}
                value={form.apkLink}
                onChangeText={(t) => setForm({ ...form, apkLink: t })}
                placeholder="https://.../app.apk"
              />

              <TouchableOpacity
                style={[styles.saveMainBtn, saving && { opacity: 0.6 }]}
                onPress={handleSaveProject}
                disabled={saving}
              >
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>
                  {saving ? 'Saving...' : editingProj ? 'Save Project Changes' : 'Create Project'}
                </Text>
              </TouchableOpacity>
              <View style={{ height: 24 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* STATUS & LEVEL UPDATE MODAL */}
      <Modal visible={Boolean(statusProj)} transparent animationType="fade" onRequestClose={() => setStatusProj(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>⚙️ Update Status & Level</Text>
              <TouchableOpacity onPress={() => setStatusProj(null)}><Text style={styles.closeX}>✕</Text></TouchableOpacity>
            </View>
            <ScrollView style={{ padding: 14 }}>
              <Text style={{ fontWeight: '800', fontSize: 14, color: '#0F172A', marginBottom: 10 }}>{statusProj?.projectName}</Text>
              <Text style={styles.fieldLabel}>Status</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {PROJECT_STATUSES.map((st) => (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setStatusForm({ ...statusForm, status: st })}
                    style={[styles.filterChip, statusForm.status === st && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, statusForm.status === st && styles.filterChipTextActive]}>{st}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.fieldLabel}>Level</Text>
              <TextInput style={styles.input} value={statusForm.level} onChangeText={(t) => setStatusForm({ ...statusForm, level: t })} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: 10 }}>
                {PROJECT_LEVEL_PRESETS.map((lv) => (
                  <TouchableOpacity key={lv} style={styles.quickChip} onPress={() => setStatusForm({ ...statusForm, level: lv })}>
                    <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#334155' }}>{lv}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.fieldLabel}>Update Note</Text>
              <TextInput style={styles.input} value={statusForm.note} onChangeText={(t) => setStatusForm({ ...statusForm, note: t })} placeholder="Progress remark..." />
              <TouchableOpacity style={styles.saveMainBtn} onPress={handleSaveStatusLevel} disabled={updatingStatus}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>{updatingStatus ? 'Updating...' : 'Save Status & Level'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* BM APPROVAL MODAL */}
      <Modal visible={Boolean(approvalProj)} transparent animationType="fade" onRequestClose={() => setApprovalProj(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '80%' }]}>
            <View style={[styles.modalHeader, { backgroundColor: '#065F46' }]}>
              <Text style={styles.modalTitle}>🛡️ Branch Manager Approval</Text>
              <TouchableOpacity onPress={() => setApprovalProj(null)}><Text style={styles.closeX}>✕</Text></TouchableOpacity>
            </View>
            <ScrollView style={{ padding: 14 }}>
              <Text style={{ fontWeight: '800', fontSize: 14, color: '#0F172A', marginBottom: 10 }}>{approvalProj?.projectName}</Text>
              <Text style={styles.fieldLabel}>Approval Decision</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                {[
                  { id: 'Approved', label: '✅ Approve' },
                  { id: 'Rejected', label: '❌ Reject' },
                  { id: 'Pending', label: '⏳ Pending' },
                ].map((opt) => (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => setApprovalForm({ ...approvalForm, bmApprovalStatus: opt.id })}
                    style={[styles.filterChip, approvalForm.bmApprovalStatus === opt.id && styles.filterChipActive]}
                  >
                    <Text style={[styles.filterChipText, approvalForm.bmApprovalStatus === opt.id && styles.filterChipTextActive]}>{opt.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={styles.fieldLabel}>Level</Text>
              <TextInput style={styles.input} value={approvalForm.level} onChangeText={(t) => setApprovalForm({ ...approvalForm, level: t })} />
              <Text style={styles.fieldLabel}>Approval Remark</Text>
              <TextInput style={styles.input} value={approvalForm.bmApprovalNote} onChangeText={(t) => setApprovalForm({ ...approvalForm, bmApprovalNote: t })} placeholder="Feedback / Approval note" />
              <TouchableOpacity style={[styles.saveMainBtn, { backgroundColor: '#059669' }]} onPress={handleSaveApproval} disabled={savingApproval}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>{savingApproval ? 'Saving...' : 'Save BM Approval'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollContent: { padding: 12, paddingBottom: 30 },
  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  headerSub: { fontSize: 11.5, color: '#64748B', marginTop: 2 },
  addBtn: { backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 9 },
  addBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  filterCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 10 },
  searchInput: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, fontSize: 13, color: '#0F172A', marginBottom: 8 },
  filterChip: { backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  filterChipActive: { backgroundColor: '#0F172A' },
  filterChipText: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  filterChipTextActive: { color: '#FFFFFF' },
  emptyCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0' },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 4 },
  projCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 13, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  projTitle: { fontSize: 15.5, fontWeight: '800', color: '#0F172A' },
  projMeta: { fontSize: 11.5, color: '#64748B', marginTop: 2, fontWeight: '600' },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, marginBottom: 8 },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7 },
  pillText: { fontSize: 11, fontWeight: '800' },
  linkPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    marginTop: 5,
  },
  typeBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  typeBadgeText: { fontSize: 10.5, fontWeight: '800' },
  linkLabelText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#0F172A' },
  openText: { fontSize: 11, fontWeight: '800', color: '#2563EB' },
  bmNoteBox: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A', borderWidth: 1, borderRadius: 7, padding: 7, marginTop: 8 },
  bmNoteText: { fontSize: 11.5, color: '#92400E', fontWeight: '600' },
  actionRow: { flexDirection: 'row', gap: 6, marginTop: 8 },
  actBtn: { flex: 1, paddingVertical: 7, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  actBtnText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '88%', overflow: 'hidden' },
  modalHeader: { backgroundColor: '#0F172A', padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  closeX: { color: '#CBD5E1', fontSize: 18, fontWeight: '800', paddingHorizontal: 4 },
  devBox: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', borderWidth: 1, borderRadius: 10, padding: 11, marginBottom: 12 },
  devBoxTitle: { fontSize: 12.5, fontWeight: '800', color: '#1E3A8A', marginBottom: 6 },
  devPill: { backgroundColor: '#DBEAFE', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  devPillText: { color: '#1E40AF', fontSize: 12, fontWeight: '800' },
  subHeading: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginBottom: 8 },
  detailLinkCard: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 9 },
  miniOpenBtn: { backgroundColor: '#2563EB', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6 },
  credBox: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 7, padding: 8, marginTop: 7 },
  credText: { fontSize: 12, fontWeight: '700', color: '#0F172A', marginBottom: 2 },
  fieldLabel: { fontSize: 12, fontWeight: '800', color: '#334155', marginBottom: 5 },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, color: '#0F172A', marginBottom: 10, backgroundColor: '#FFF' },
  inlineAddBtn: { backgroundColor: '#2563EB', paddingHorizontal: 14, justifyContent: 'center', borderRadius: 8 },
  quickChip: { backgroundColor: '#F1F5F9', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: '#CBD5E1' },
  linkEditBox: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 10, marginBottom: 10 },
  miniTypeBtn: { backgroundColor: '#E2E8F0', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  saveMainBtn: { backgroundColor: '#2563EB', paddingVertical: 12, borderRadius: 10, alignItems: 'center', marginTop: 6 },
  linkDetailCard: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 9, marginTop: 6 },
  sketchUrlBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#94A3B8', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  inlineDetailsBox: { backgroundColor: '#F8FAFC', borderWidth: 1.5, borderColor: '#93C5FD', borderRadius: 10, padding: 10, marginTop: 8 },
});
