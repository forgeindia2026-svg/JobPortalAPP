import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
} from 'react-native';
import { theme } from '../../styles/theme';
import apiClient from '../../services/api';
import hrService from '../../services/hrService';
import BranchItProjectsScreen from '../BranchManager/BranchItProjectsScreen';

export default function AdminHierarchyScreen({ initialTab = 'team_leaders' }) {
  const [activeSubTab, setActiveSubTab] = useState(initialTab);
  const [bms, setBms] = useState([]);
  const [tls, setTls] = useState([]);
  const [hrs, setHrs] = useState([]);
  const [hrManagers, setHrManagers] = useState([]);
  const [itProjectsCount, setItProjectsCount] = useState(0);
  const [selectedBranchTab, setSelectedBranchTab] = useState('team_leaders'); // 'team_leaders' | 'it_projects'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Sync initialTab if changed
  useEffect(() => {
    if (initialTab) {
      setActiveSubTab(initialTab);
    }
  }, [initialTab]);

  // Add BM Modal
  const [bmModalVisible, setBmModalVisible] = useState(false);
  const [bmForm, setBmForm] = useState({ name: '', email: '', password: '', mobile: '', branch: '' });
  const [bmSaving, setBmSaving] = useState(false);

  // Add HR Manager Modal
  const [hrManagerModalVisible, setHrManagerModalVisible] = useState(false);
  const [hrManagerForm, setHrManagerForm] = useState({ name: '', email: '', password: '', mobile: '' });
  const [hrManagerSaving, setHrManagerSaving] = useState(false);

  // Assign HR Modal
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [selectedTlForAssign, setSelectedTlForAssign] = useState(null);
  const [assigningHrId, setAssigningHrId] = useState(null);
  const [selectedBmId, setSelectedBmId] = useState(null);
  const selectedBm = bms.find(b => b.id === selectedBmId) || null;

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [bmRes, tlRes, hrData, hrMgrRes, itRes] = await Promise.all([
        apiClient.get('/api/users/branch-managers'),
        apiClient.get('/api/users/team-leaders'),
        hrService.getHrs(),
        apiClient.get('/api/users/hr-managers').catch(() => ({ data: [] })),
        apiClient.get('/api/branch-it-projects').catch(() => ({ data: [] }))
      ]);
      setBms(Array.isArray(bmRes.data) ? bmRes.data : []);
      setTls(Array.isArray(tlRes.data) ? tlRes.data : []);
      setHrs(Array.isArray(hrData) ? hrData : []);
      setHrManagers(Array.isArray(hrMgrRes.data) ? hrMgrRes.data : []);
      setItProjectsCount(Array.isArray(itRes.data) ? itRes.data.length : 0);
    } catch (err) {
      console.error('Error fetching hierarchy data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // TL Approval
  const handleTlApproval = (tlId, tlName, status) => {
    const action = status === 'approved' ? 'Approve' : 'Reject';
    Alert.alert(
      `${action} Team Leader`,
      `Are you sure you want to ${action.toLowerCase()} "${tlName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action,
          style: status === 'approved' ? 'default' : 'destructive',
          onPress: async () => {
            try {
              await apiClient.put(`/api/users/team-leaders/${tlId}/approval`, { status });
              Alert.alert('Success', `Team Leader "${tlName}" has been ${status}!`);
              loadData();
            } catch (err) {
              Alert.alert('Error', err.response?.data?.error || 'Failed to update approval');
            }
          }
        }
      ]
    );
  };

  // Create BM
  const handleSaveBm = async () => {
    if (!bmForm.name || !bmForm.email || !bmForm.password || !bmForm.branch) {
      Alert.alert('Required Fields', 'Please fill name, email, password, and branch name.');
      return;
    }
    setBmSaving(true);
    try {
      await apiClient.post('/api/users/branch-managers', bmForm);
      Alert.alert('Success', 'Branch Manager created successfully!');
      setBmForm({ name: '', email: '', password: '', mobile: '', branch: '' });
      setBmModalVisible(false);
      loadData();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to create Branch Manager');
    } finally {
      setBmSaving(false);
    }
  };

  // Create HR Manager
  const handleSaveHrManager = async () => {
    if (!hrManagerForm.name || !hrManagerForm.email || !hrManagerForm.password) {
      Alert.alert('Required Fields', 'Please enter Name, Email, and Password.');
      return;
    }
    setHrManagerSaving(true);
    try {
      await apiClient.post('/api/users/hr-managers', hrManagerForm);
      Alert.alert('Success', '👑 HR Manager created successfully with Centralized All-Branch oversight!');
      setHrManagerForm({ name: '', email: '', password: '', mobile: '' });
      setHrManagerModalVisible(false);
      loadData();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to create HR Manager');
    } finally {
      setHrManagerSaving(false);
    }
  };

  // Delete HR Manager
  const handleDeleteHrManager = (id, name) => {
    Alert.alert('Delete HR Manager', `Are you sure you want to delete HR Manager "${name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/api/users/hr-managers/${id}`);
            Alert.alert('Success', `HR Manager "${name}" deleted.`);
            loadData();
          } catch (err) {
            Alert.alert('Error', err.response?.data?.error || 'Failed to delete HR Manager');
          }
        }
      }
    ]);
  };

  // Delete BM
  const handleDeleteBm = (id, name) => {
    Alert.alert('Delete Branch Manager', `Are you sure you want to delete "${name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/api/users/branch-managers/${id}`);
            loadData();
          } catch (err) {
            Alert.alert('Error', 'Failed to delete Branch Manager');
          }
        }
      }
    ]);
  };

  // Delete TL
  const handleDeleteTl = (id, name) => {
    Alert.alert('Delete Team Leader', `Delete "${name}"? Assigned HRs will be unassigned.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.delete(`/api/users/team-leaders/${id}`);
            loadData();
          } catch (err) {
            Alert.alert('Error', 'Failed to delete Team Leader');
          }
        }
      }
    ]);
  };

  // Toggle HR Assignment
  const handleToggleHr = async (hrId, isCurrentlyAssigned, targetTlId) => {
    setAssigningHrId(hrId);
    try {
      await apiClient.put(`/api/users/hr/${hrId}/assign-tl`, {
        teamLeaderId: isCurrentlyAssigned ? null : targetTlId
      });
      loadData();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to update HR assignment');
    } finally {
      setAssigningHrId(null);
    }
  };

  const pendingTls = tls.filter(t => t.approvalStatus === 'pending');
  const approvedTls = tls.filter(t => t.approvalStatus === 'approved');

  return (
    <View style={styles.container}>
      {/* Sub Tabs */}
      <View style={styles.subTabHeader}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subTabScroll}>
          <TouchableOpacity
            style={[styles.subTabBtn, activeSubTab === 'team_leaders' && styles.subTabBtnActive]}
            onPress={() => { setSelectedBmId(null); setActiveSubTab('team_leaders'); }}
          >
            <Text style={[styles.subTabBtnText, activeSubTab === 'team_leaders' && styles.subTabBtnTextActive]}>
              Team Leaders ({tls.length})
            </Text>
            {pendingTls.length > 0 && (
              <View style={styles.pendingBadge}>
                <Text style={styles.pendingBadgeText}>{pendingTls.length}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.subTabBtn, activeSubTab === 'branch_managers' && styles.subTabBtnActive]}
            onPress={() => { setSelectedBmId(null); setActiveSubTab('branch_managers'); }}
          >
            <Text style={[styles.subTabBtnText, activeSubTab === 'branch_managers' && styles.subTabBtnTextActive]}>
              Branch Managers ({bms.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.subTabBtn, activeSubTab === 'it_projects' && styles.subTabBtnActive]}
            onPress={() => { setSelectedBmId(null); setActiveSubTab('it_projects'); }}
          >
            <Text style={[styles.subTabBtnText, activeSubTab === 'it_projects' && styles.subTabBtnTextActive]}>
              💻 IT Team & Projects ({itProjectsCount})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.subTabBtn, activeSubTab === 'hr_managers' && styles.subTabBtnActive]}
            onPress={() => { setSelectedBmId(null); setActiveSubTab('hr_managers'); }}
          >
            <Text style={[styles.subTabBtnText, activeSubTab === 'hr_managers' && styles.subTabBtnTextActive]}>
              👑 HR Managers ({hrManagers.length})
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {selectedBm ? (() => {
          const bmTls = tls.filter(x => x.branchManagerId === selectedBm.id);
          const bmTlIds = bmTls.map(x => x.id);
          const bmHrs = hrs.filter(h => bmTlIds.includes(h.teamLeaderId));
          return (
            <View>
              <TouchableOpacity style={styles.backBtn} onPress={() => setSelectedBmId(null)}>
                <Text style={styles.backBtnText}>← Back to Branch Managers</Text>
              </TouchableOpacity>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>{selectedBm.name}</Text>
                <Text style={styles.cardSub}>{selectedBm.email} • {selectedBm.mobile || 'No mobile'}</Text>
                <View style={[styles.badgeBranch, { alignSelf: 'flex-start', marginTop: 8 }]}>
                  <Text style={styles.badgeBranchText}>🏢 {selectedBm.branch || selectedBm.location || 'Main Branch'}</Text>
                </View>
                <View style={styles.metricGrid}>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricVal}>{bmTls.length}</Text>
                    <Text style={styles.metricLabel}>TLs</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={[styles.metricVal, { color: '#16a34a' }]}>{bmTls.filter(x => x.approvalStatus === 'approved').length}</Text>
                    <Text style={styles.metricLabel}>Approved</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={[styles.metricVal, { color: '#d97706' }]}>{bmTls.filter(x => x.approvalStatus === 'pending').length}</Text>
                    <Text style={styles.metricLabel}>Pending</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={[styles.metricVal, { color: '#7c3aed' }]}>{bmHrs.length}</Text>
                    <Text style={styles.metricLabel}>HRs</Text>
                  </View>
                </View>
              </View>

              {/* Branch Drilldown Subtabs: Team Leaders vs IT Team */}
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
                <TouchableOpacity
                  style={[
                    styles.branchPillBtn,
                    selectedBranchTab === 'team_leaders' && styles.branchPillBtnActive
                  ]}
                  onPress={() => setSelectedBranchTab('team_leaders')}
                >
                  <Text style={[styles.branchPillText, selectedBranchTab === 'team_leaders' && styles.branchPillTextActive]}>
                    👥 Team Leaders ({bmTls.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.branchPillBtn,
                    selectedBranchTab === 'it_projects' && styles.branchPillBtnActive
                  ]}
                  onPress={() => setSelectedBranchTab('it_projects')}
                >
                  <Text style={[styles.branchPillText, selectedBranchTab === 'it_projects' && styles.branchPillTextActive]}>
                    💻 IT Team & Projects
                  </Text>
                </TouchableOpacity>
              </View>

              {selectedBranchTab === 'it_projects' ? (
                <BranchItProjectsScreen
                  currentUser={{ role: 'admin', name: 'Super Admin' }}
                  branchFilter={selectedBm.branch}
                  branchManagerId={selectedBm.id}
                />
              ) : (
                <>
                  <Text style={styles.detailHeading}>Team Leaders & their HRs</Text>
              {bmTls.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No Team Leaders</Text>
                  <Text style={styles.emptySubtitle}>No Team Leaders added under this branch yet.</Text>
                </View>
              ) : bmTls.map(x => {
                const tlHrs = hrs.filter(h => h.teamLeaderId === x.id);
                return (
                  <View key={x.id} style={[styles.card, x.approvalStatus === 'pending' && styles.cardPending]}>
                    <View style={styles.cardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{x.name}</Text>
                        <Text style={styles.cardSub}>{x.email}</Text>
                      </View>
                      {x.approvalStatus === 'approved' ? (
                        <View style={styles.badgeApproved}>
                          <Text style={styles.badgeApprovedText}>✓ Approved</Text>
                        </View>
                      ) : (
                        <View style={styles.badgePending}>
                          <Text style={styles.badgePendingText}>⏳ Pending</Text>
                        </View>
                      )}
                    </View>
                    <Text style={{ fontSize: 12, color: '#475569', marginBottom: 6 }}>
                      Assigned HRs: <Text style={{ fontWeight: '700', color: '#0284c7' }}>{tlHrs.length} members</Text>
                    </Text>
                    {tlHrs.length > 0 && (
                      <View style={{ backgroundColor: '#f8fafc', borderRadius: 8, padding: 8, gap: 4 }}>
                        {tlHrs.map(h => (
                          <Text key={h.id} style={{ fontSize: 11, color: '#334155' }}>
                            • {h.name} ({h.email})
                          </Text>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
                </>
              )}
            </View>
          );
        })() : null}

        {/* Top KPIs for BMs/TLs or HR Managers */}
        {!selectedBm && activeSubTab === 'team_leaders' && (
          <View style={styles.kpiRow}>
            <View style={[styles.kpiCard, { borderColor: '#e2e8f0' }]}>
              <Text style={styles.kpiNum}>{tls.length}</Text>
              <Text style={styles.kpiLabel}>Total TLs</Text>
            </View>
            <View style={[styles.kpiCard, { borderColor: '#bbf7d0', backgroundColor: '#f0fdf4' }]}>
              <Text style={[styles.kpiNum, { color: '#16a34a' }]}>{approvedTls.length}</Text>
              <Text style={[styles.kpiLabel, { color: '#15803d' }]}>Approved</Text>
            </View>
            <View style={[styles.kpiCard, { borderColor: '#fde68a', backgroundColor: '#fffdf7' }]}>
              <Text style={[styles.kpiNum, { color: '#d97706' }]}>{pendingTls.length}</Text>
              <Text style={[styles.kpiLabel, { color: '#b45309' }]}>Pending</Text>
            </View>
            <View style={[styles.kpiCard, { borderColor: '#ddd6fe', backgroundColor: '#faf5ff' }]}>
              <Text style={[styles.kpiNum, { color: '#7c3aed' }]}>{hrs.length}</Text>
              <Text style={[styles.kpiLabel, { color: '#5b21b6' }]}>Total HRs</Text>
            </View>
          </View>
        )}

        {!selectedBm && activeSubTab === 'hr_managers' && (
          <View style={styles.kpiRow}>
            <View style={[styles.kpiCard, { borderColor: '#e9d5ff', backgroundColor: '#faf5ff' }]}>
              <Text style={[styles.kpiNum, { color: '#7c3aed' }]}>{hrManagers.length}</Text>
              <Text style={[styles.kpiLabel, { color: '#6b21a8' }]}>HR Managers</Text>
            </View>
            <View style={[styles.kpiCard, { borderColor: '#bbf7d0', backgroundColor: '#f0fdf4' }]}>
              <Text style={[styles.kpiNum, { color: '#16a34a' }]}>{bms.length}</Text>
              <Text style={[styles.kpiLabel, { color: '#15803d' }]}>Total Branches</Text>
            </View>
            <View style={[styles.kpiCard, { borderColor: '#ddd6fe', backgroundColor: '#f5f3ff' }]}>
              <Text style={[styles.kpiNum, { color: '#4338ca' }]}>{hrs.length}</Text>
              <Text style={[styles.kpiLabel, { color: '#3730a3' }]}>Overseen HRs</Text>
            </View>
          </View>
        )}

        {/* Action Button for BMs */}
        {!selectedBm && activeSubTab === 'branch_managers' && (
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => setBmModalVisible(true)}
          >
            <Text style={styles.addBtnText}>+ Add Branch Manager</Text>
          </TouchableOpacity>
        )}

        {/* Action Button for HR Managers */}
        {!selectedBm && activeSubTab === 'hr_managers' && (
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: '#7c3aed' }]}
            onPress={() => setHrManagerModalVisible(true)}
          >
            <Text style={styles.addBtnText}>+ Add HR Manager</Text>
          </TouchableOpacity>
        )}

        {loading ? (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color="#0284c7" />
          </View>
        ) : selectedBm ? null : activeSubTab === 'team_leaders' ? (
          /* TEAM LEADERS LIST */
          tls.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Team Leaders</Text>
              <Text style={styles.emptySubtitle}>Branch Managers add Team Leaders from their Branch portal.</Text>
            </View>
          ) : (
            tls.map((tl) => (
              <View
                key={tl.id}
                style={[
                  styles.card,
                  tl.approvalStatus === 'pending' && styles.cardPending
                ]}
              >
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{tl.name}</Text>
                    <Text style={styles.cardSub}>{tl.email} • {tl.mobile || 'No mobile'}</Text>
                  </View>
                  {tl.approvalStatus === 'approved' ? (
                    <View style={styles.badgeApproved}>
                      <Text style={styles.badgeApprovedText}>✓ Approved</Text>
                    </View>
                  ) : tl.approvalStatus === 'rejected' ? (
                    <View style={styles.badgeRejected}>
                      <Text style={styles.badgeRejectedText}>✕ Rejected</Text>
                    </View>
                  ) : (
                    <View style={styles.badgePending}>
                      <Text style={styles.badgePendingText}>⏳ Pending Approval</Text>
                    </View>
                  )}
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Branch:</Text>
                  <Text style={styles.infoVal}>{tl.branch || 'Main Branch'}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Branch Manager:</Text>
                  <Text style={styles.infoVal}>{tl.branchManagerName || 'Unassigned'}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Assigned HRs:</Text>
                  <Text style={[styles.infoVal, { fontWeight: '700', color: '#0284c7' }]}>
                    {tl.assignedHrsCount || 0} HRs
                  </Text>
                </View>

                {/* Actions */}
                <View style={styles.actionRow}>
                  {tl.approvalStatus === 'pending' ? (
                    <>
                      <TouchableOpacity
                        style={[styles.btnAction, { backgroundColor: '#16a34a' }]}
                        onPress={() => handleTlApproval(tl.id, tl.name, 'approved')}
                      >
                        <Text style={styles.btnActionText}>✓ Approve TL</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.btnAction, { backgroundColor: '#fee2e2' }]}
                        onPress={() => handleTlApproval(tl.id, tl.name, 'rejected')}
                      >
                        <Text style={[styles.btnActionText, { color: '#dc2626' }]}>✕ Reject</Text>
                      </TouchableOpacity>
                    </>
                  ) : tl.approvalStatus === 'approved' ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      <TouchableOpacity
                        style={[styles.btnAction, { backgroundColor: '#0284c7' }]}
                        onPress={() => {
                          setSelectedTlForAssign(tl);
                          setAssignModalVisible(true);
                        }}
                      >
                        <Text style={styles.btnActionText}>👥 Assign HRs ({tl.assignedHrsCount || 0})</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.btnAction,
                          {
                            backgroundColor: tl.showTlBadge !== false ? '#fef08a' : '#f1f5f9',
                            borderWidth: 1,
                            borderColor: tl.showTlBadge !== false ? '#facc15' : '#cbd5e1',
                          },
                        ]}
                        onPress={async () => {
                          try {
                            const nextShow = !(tl.showTlBadge !== false);
                            await apiClient.put(`/api/users/team-leaders/${tl.id}/badge`, { showTlBadge: nextShow });
                            Alert.alert('Updated', `TL Badge ${nextShow ? 'ON' : 'OFF'} for ${tl.name}!`);
                            fetchData();
                          } catch {}
                        }}
                      >
                        <Text style={[styles.btnActionText, { color: tl.showTlBadge !== false ? '#854d0e' : '#64748b' }]}>
                          👑 TL: {tl.showTlBadge !== false ? 'ON' : 'OFF'}
                        </Text>
                      </TouchableOpacity>
                      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fcd34d', borderRadius: 8, paddingHorizontal: 4, paddingVertical: 2, gap: 4 }}>
                        <TouchableOpacity
                          disabled={(tl.tlStreakWeeks || 1) <= 1}
                          onPress={async () => {
                            try {
                              await apiClient.put(`/api/users/team-leaders/${tl.id}/streak`, { action: 'decrement' });
                              Alert.alert('Updated', `${tl.name} streak reduced to ${Math.max(1, (tl.tlStreakWeeks || 1) - 1)} week(s)!`);
                              fetchData();
                            } catch {}
                          }}
                          style={{ backgroundColor: (tl.tlStreakWeeks || 1) <= 1 ? '#e2e8f0' : '#ef4444', borderRadius: 5, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Text style={{ color: (tl.tlStreakWeeks || 1) <= 1 ? '#94a3b8' : '#ffffff', fontWeight: '900', fontSize: 13 }}>−</Text>
                        </TouchableOpacity>
                        <Text style={{ color: '#92400e', fontWeight: '800', fontSize: 11, paddingHorizontal: 2 }}>
                          🔥 Wk {tl.tlStreakWeeks || 1}
                        </Text>
                        <TouchableOpacity
                          onPress={async () => {
                            try {
                              await apiClient.put(`/api/users/team-leaders/${tl.id}/streak`, { action: 'increment' });
                              Alert.alert('Updated', `${tl.name} streak updated to ${(tl.tlStreakWeeks || 1) + 1} weeks!`);
                              fetchData();
                            } catch {}
                          }}
                          style={{ backgroundColor: '#16a34a', borderRadius: 5, width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Text style={{ color: '#ffffff', fontWeight: '900', fontSize: 13 }}>+</Text>
                        </TouchableOpacity>
                      </View>
                      <TouchableOpacity
                        style={[styles.btnAction, { backgroundColor: '#fff7ed', borderWidth: 1, borderColor: '#fdba74' }]}
                        onPress={() => handleTlApproval(tl.id, tl.name, 'deactivated')}
                      >
                        <Text style={[styles.btnActionText, { color: '#c2410c' }]}>Deactivate</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[styles.btnAction, { backgroundColor: '#059669' }]}
                      onPress={() => handleTlApproval(tl.id, tl.name, 'approved')}
                    >
                      <Text style={styles.btnActionText}>Re-Approve</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.btnAction, { backgroundColor: '#f1f5f9' }]}
                    onPress={() => handleDeleteTl(tl.id, tl.name)}
                  >
                    <Text style={[styles.btnActionText, { color: '#ef4444' }]}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )
        ) : activeSubTab === 'branch_managers' ? (
          /* BRANCH MANAGERS LIST */
          bms.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Branch Managers</Text>
              <Text style={styles.emptySubtitle}>Click "+ Add Branch Manager" above to register a Branch Manager.</Text>
            </View>
          ) : (
            bms.map((bm) => (
              <TouchableOpacity key={bm.id} style={styles.card} activeOpacity={0.8} onPress={() => setSelectedBmId(bm.id)}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{bm.name}</Text>
                    <Text style={styles.cardSub}>{bm.email} • {bm.mobile || 'No mobile'}</Text>
                  </View>
                  <View style={styles.badgeBranch}>
                    <Text style={styles.badgeBranchText}>{bm.branch || 'Branch'}</Text>
                  </View>
                </View>

                <View style={styles.metricGrid}>
                  <View style={styles.metricBox}>
                    <Text style={styles.metricVal}>{bm.tlsCount || 0}</Text>
                    <Text style={styles.metricLabel}>Total TLs</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={[styles.metricVal, { color: '#16a34a' }]}>{bm.approvedTlsCount || 0}</Text>
                    <Text style={styles.metricLabel}>Approved</Text>
                  </View>
                  <View style={styles.metricBox}>
                    <Text style={[styles.metricVal, { color: '#0284c7' }]}>{bm.hrsCount || 0}</Text>
                    <Text style={styles.metricLabel}>Total HRs</Text>
                  </View>
                </View>

                <View style={{ marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 12, color: '#0284c7', fontWeight: '700' }}>Tap to view TLs & HRs →</Text>
                  <TouchableOpacity
                    style={[styles.btnAction, { backgroundColor: '#fee2e2', paddingVertical: 4, paddingHorizontal: 8 }]}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleDeleteBm(bm.id, bm.name);
                    }}
                  >
                    <Text style={{ color: '#dc2626', fontSize: 11, fontWeight: '700' }}>Delete</Text>
                  </TouchableOpacity>
                </View>

                {/* 💻 IT Projects Quick Access Button */}
                <TouchableOpacity
                  style={{
                    marginTop: 8,
                    backgroundColor: '#eff6ff',
                    borderColor: '#bfdbfe',
                    borderWidth: 1,
                    borderRadius: 8,
                    paddingVertical: 7,
                    paddingHorizontal: 10,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6
                  }}
                  onPress={(e) => {
                    e.stopPropagation();
                    setSelectedBmId(bm.id);
                    setSelectedBranchTab('it_projects');
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={{ fontSize: 13 }}>💻</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#1d4ed8' }}>
                    View Branch IT Projects →
                  </Text>
                </TouchableOpacity>
              </TouchableOpacity>
            ))
          )
        ) : activeSubTab === 'it_projects' ? (
          /* COMPANY-WIDE IT PROJECTS & TEAM */
          <BranchItProjectsScreen
            currentUser={{ role: 'admin', name: 'Super Admin' }}
          />
        ) : (
          /* HR MANAGERS LIST */
          hrManagers.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No HR Managers Registered</Text>
              <Text style={styles.emptySubtitle}>
                Tap "+ Add HR Manager" above to create an HR Manager with Centralized All-Branch oversight.
              </Text>
            </View>
          ) : (
            hrManagers.map((hrm) => (
              <View key={hrm.id || hrm._id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={styles.cardTitle}>{hrm.name}</Text>
                      <View style={[styles.badgeBranch, { backgroundColor: '#f3e8ff' }]}>
                        <Text style={[styles.badgeBranchText, { color: '#7c3aed' }]}>👑 Centralized HR Manager</Text>
                      </View>
                    </View>
                    <Text style={styles.cardSub}>{hrm.email} • {hrm.mobile || 'No mobile'}</Text>
                  </View>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Branch Scope:</Text>
                  <Text style={[styles.infoVal, { fontWeight: '700', color: '#16a34a' }]}>
                    🌐 All Branches (Full Oversight)
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Incentives:</Text>
                  <Text style={[styles.infoVal, { color: '#64748b' }]}>
                    Management Role (No Claim)
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Account Status:</Text>
                  <Text style={[styles.infoVal, { color: '#059669', fontWeight: '700' }]}>
                    Active
                  </Text>
                </View>

                {/* Actions */}
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.btnAction, { backgroundColor: '#fee2e2', flex: 1 }]}
                    onPress={() => handleDeleteHrManager(hrm.id || hrm._id, hrm.name)}
                  >
                    <Text style={[styles.btnActionText, { color: '#dc2626' }]}>🗑️ Delete HR Manager</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )
        )}
      </ScrollView>

      {/* MODAL: ADD BM */}
      <Modal visible={bmModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Branch Manager</Text>
            <Text style={styles.modalSub}>Create a new Branch Manager to manage branches & approve Team Leaders.</Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Full Name *"
              value={bmForm.name}
              onChangeText={(t) => setBmForm({ ...bmForm, name: t })}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Email Address *"
              keyboardType="email-address"
              autoCapitalize="none"
              value={bmForm.email}
              onChangeText={(t) => setBmForm({ ...bmForm, email: t })}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Password *"
              secureTextEntry
              value={bmForm.password}
              onChangeText={(t) => setBmForm({ ...bmForm, password: t })}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Mobile Number"
              keyboardType="phone-pad"
              value={bmForm.mobile}
              onChangeText={(t) => setBmForm({ ...bmForm, mobile: t })}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Branch Name / Location *"
              value={bmForm.branch}
              onChangeText={(t) => setBmForm({ ...bmForm, branch: t })}
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#f1f5f9' }]}
                onPress={() => setBmModalVisible(false)}
              >
                <Text style={{ fontWeight: '600', color: '#475569' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#0284c7' }]}
                disabled={bmSaving}
                onPress={handleSaveBm}
              >
                <Text style={{ fontWeight: '700', color: '#fff' }}>
                  {bmSaving ? 'Saving...' : 'Create Manager'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL: ADD HR MANAGER */}
      <Modal visible={hrManagerModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <Text style={{ fontSize: 22 }}>👑</Text>
              <Text style={styles.modalTitle}>Add HR Manager</Text>
            </View>
            <Text style={styles.modalSub}>
              HR Managers have full centralized visibility over all branches, teams, and candidates.
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Full Name *"
              value={hrManagerForm.name}
              onChangeText={(t) => setHrManagerForm({ ...hrManagerForm, name: t })}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Email Address *"
              keyboardType="email-address"
              autoCapitalize="none"
              value={hrManagerForm.email}
              onChangeText={(t) => setHrManagerForm({ ...hrManagerForm, email: t })}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Temporary Password *"
              secureTextEntry
              value={hrManagerForm.password}
              onChangeText={(t) => setHrManagerForm({ ...hrManagerForm, password: t })}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Mobile Number (Optional)"
              keyboardType="phone-pad"
              value={hrManagerForm.mobile}
              onChangeText={(t) => setHrManagerForm({ ...hrManagerForm, mobile: t })}
            />

            <View style={{ backgroundColor: '#f3e8ff', borderRadius: 8, padding: 10, marginVertical: 6, borderWidth: 1, borderColor: '#e9d5ff' }}>
              <Text style={{ fontSize: 12, color: '#6b21a8', lineHeight: 16 }}>
                👑 <Text style={{ fontWeight: '700' }}>Centralized Access:</Text> Automatically granted access to all branches. HR Managers manage team operations and cannot claim candidate incentive payouts.
              </Text>
            </View>

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#f1f5f9' }]}
                onPress={() => setHrManagerModalVisible(false)}
              >
                <Text style={{ fontWeight: '600', color: '#475569' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#7c3aed' }]}
                disabled={hrManagerSaving}
                onPress={handleSaveHrManager}
              >
                <Text style={{ fontWeight: '700', color: '#fff' }}>
                  {hrManagerSaving ? 'Creating...' : 'Create HR Manager'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL: ASSIGN HRs TO TL */}
      <Modal visible={assignModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '80%' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={styles.modalTitle}>Assign HRs to Team Leader</Text>
              <TouchableOpacity
                onPress={() => setAssignModalVisible(false)}
                style={{ padding: 6, backgroundColor: '#f1f5f9', borderRadius: 20 }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={{ fontSize: 16, fontWeight: '800', color: '#64748b', lineHeight: 18 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.modalSub}>
              TL: <Text style={{ fontWeight: '700', color: '#0284c7' }}>{selectedTlForAssign?.name}</Text> ({selectedTlForAssign?.branch})
            </Text>

            <ScrollView style={{ marginTop: 10 }}>
              {hrs.map((hr) => {
                const isAssigned = hr.teamLeaderId === selectedTlForAssign?.id;
                const isBusy = assigningHrId === hr.id;

                return (
                  <View
                    key={hr.id}
                    style={[
                      styles.assignHrItem,
                      isAssigned && styles.assignHrItemActive
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.assignHrName}>{hr.name}</Text>
                      <Text style={styles.assignHrSub}>{hr.email} | Code: {hr.referralCode || 'N/A'}</Text>
                      {hr.teamLeaderId && hr.teamLeaderId !== selectedTlForAssign?.id && (
                        <Text style={{ fontSize: 11, color: '#d97706', marginTop: 2 }}>
                          Assigned to: {hr.teamLeaderName || 'Other TL'}
                        </Text>
                      )}
                    </View>

                    <TouchableOpacity
                      disabled={isBusy}
                      style={[
                        styles.assignToggleBtn,
                        isAssigned ? { backgroundColor: '#fee2e2' } : { backgroundColor: '#059669' }
                      ]}
                      onPress={() => handleToggleHr(hr.id, isAssigned, selectedTlForAssign?.id)}
                    >
                      <Text
                        style={[
                          styles.assignToggleText,
                          isAssigned && { color: '#dc2626' }
                        ]}
                      >
                        {isBusy ? '...' : isAssigned ? 'Remove' : 'Assign'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[styles.modalBtn, { backgroundColor: '#0284c7', marginTop: 15 }]}
              onPress={() => setAssignModalVisible(false)}
            >
              <Text style={{ fontWeight: '700', color: '#fff', textAlign: 'center' }}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  backBtn: { alignSelf: 'flex-start', backgroundColor: '#f1f5f9', borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14, marginBottom: 12, borderWidth: 1, borderColor: '#cbd5e1' },
  backBtnText: { color: '#475569', fontWeight: '700', fontSize: 13 },
  detailHeading: { fontSize: 15, fontWeight: '800', color: '#0f172a', marginBottom: 10, marginTop: 4 },
  subTabScroll: { flexDirection: 'row', alignItems: 'center' },
  branchPillBtn: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#cbd5e1' },
  branchPillBtnActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  branchPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  branchPillTextActive: { color: '#fff' },
  subTabHeader: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingHorizontal: 8,
  },
  subTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  subTabBtnActive: {
    borderBottomColor: '#0284c7',
  },
  subTabBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  subTabBtnTextActive: {
    color: '#0284c7',
    fontWeight: '700',
  },
  pendingBadge: {
    backgroundColor: '#f59e0b',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  pendingBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
  },
  scrollContent: { padding: 16 },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
  },
  kpiNum: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  kpiLabel: { fontSize: 11, fontWeight: '600', color: '#64748b', marginTop: 2 },
  addBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#0284c7',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    marginBottom: 12,
    elevation: 1,
  },
  cardPending: {
    borderColor: '#fde68a',
    backgroundColor: '#fffdf7',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  cardSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  badgeApproved: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeApprovedText: { color: '#059669', fontSize: 11, fontWeight: '700' },
  badgePending: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgePendingText: { color: '#b45309', fontSize: 11, fontWeight: '700' },
  badgeRejected: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeRejectedText: { color: '#dc2626', fontSize: 11, fontWeight: '700' },
  badgeBranch: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeBranchText: { color: '#1e40af', fontSize: 11, fontWeight: '700' },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  infoLabel: { fontSize: 12, color: '#64748b' },
  infoVal: { fontSize: 12, color: '#1e293b', fontWeight: '500' },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  btnAction: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnActionText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  metricGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 8,
  },
  metricBox: { flex: 1, alignItems: 'center' },
  metricVal: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  metricLabel: { fontSize: 10, color: '#64748b' },
  emptyCard: {
    padding: 40,
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  emptySubtitle: { fontSize: 12, color: '#64748b', textAlign: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', marginBottom: 4 },
  modalSub: { fontSize: 12, color: '#64748b', marginBottom: 14 },
  modalInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
    marginBottom: 10,
    color: '#0f172a',
  },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 10 },
  modalBtn: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  assignHrItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 6,
    backgroundColor: '#fff',
  },
  assignHrItemActive: {
    borderColor: '#059669',
    backgroundColor: '#f0fdf4',
  },
  assignHrName: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  assignHrSub: { fontSize: 11, color: '#64748b' },
  assignToggleBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  assignToggleText: { color: '#fff', fontWeight: '700', fontSize: 12 },
});
