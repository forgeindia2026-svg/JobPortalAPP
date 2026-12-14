import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Modal,
  Alert,
  Linking,
} from 'react-native';
import apiClient from '../../services/api';

export default function FollowUpScreen({ currentUser }) {
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'superadmin';
  const isHr = currentUser?.role === 'hr';

  const [activeTab, setActiveTab] = useState(isHr ? 'my' : 'unclaimed'); // 'my' | 'unclaimed' | 'all'
  const [applications, setApplications] = useState([]);
  const [counts, setCounts] = useState({ total: 0, unclaimed: 0, myFollowUps: 0 });
  const [serverSources, setServerSources] = useState([]);
  const [assignedSources, setAssignedSources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [hrFilter, setHrFilter] = useState('all');

  // Status Modal
  const [selectedApp, setSelectedApp] = useState(null);
  const [newStatus, setNewStatus] = useState('In Follow-up');
  const [followUpNote, setFollowUpNote] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const fetchFollowUps = useCallback(async () => {
    try {
      setLoading(true);
      const scope = activeTab === 'my' ? 'my' : activeTab === 'unclaimed' ? 'unclaimed' : 'all';
      const myId = currentUser?.id || currentUser?.referralCode || currentUser?._id || '';
      const hrIdParam = myId ? `&hrId=${encodeURIComponent(myId)}` : '';
      const res = await apiClient.get(`/api/follow-ups/pool?scope=${scope}${hrIdParam}`);
      if (res.data) {
        setApplications(Array.isArray(res.data.applications) ? res.data.applications : []);
        if (res.data.counts) setCounts(res.data.counts);
        if (Array.isArray(res.data.sourcesList)) setServerSources(res.data.sourcesList);
        if (Array.isArray(res.data.assignedSources)) setAssignedSources(res.data.assignedSources);
      }
    } catch (err) {
      console.error('Error fetching follow-ups:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, currentUser?.id, currentUser?.referralCode, currentUser?._id]);

  useEffect(() => {
    fetchFollowUps();
  }, [fetchFollowUps]);

  // If HR has 0 active follow-ups, switch tab to unclaimed pool so they immediately see available candidates
  useEffect(() => {
    if (activeTab === 'my' && counts.myFollowUps === 0 && counts.unclaimed > 0) {
      setActiveTab('unclaimed');
    }
  }, [counts.myFollowUps, counts.unclaimed]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchFollowUps();
  };

  // Claim application
  const handleClaim = async (app) => {
    const myId = currentUser?.id || currentUser?.referralCode;
    if (!myId) return;
    try {
      const targetAppId = app.id || app._id;
      await apiClient.post(`/api/follow-ups/${targetAppId}/claim`, {
        hrId: myId,
        hrName: currentUser.name || 'HR'
      });
      Alert.alert('Success', 'Application picked to your follow-up list!');
      fetchFollowUps();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to claim application');
    }
  };

  // Release application
  const handleRelease = (app) => {
    Alert.alert(
      'Release Application',
      `Release "${app.candidateName}" back to the shared pool?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Release',
          style: 'destructive',
          onPress: async () => {
            try {
              const targetAppId = app.id || app._id;
              const myId = currentUser?.id || currentUser?.referralCode;
              await apiClient.post(`/api/follow-ups/${targetAppId}/release`, {
                hrId: myId,
                hrName: currentUser?.name || 'HR',
                reason: 'Released by HR'
              });
              fetchFollowUps();
            } catch (err) {
              Alert.alert('Error', 'Failed to release application');
            }
          }
        }
      ]
    );
  };

  // Save follow-up status
  const handleSaveStatus = async () => {
    if (!selectedApp) return;
    setSavingStatus(true);
    try {
      const targetAppId = selectedApp.id || selectedApp._id;
      const myId = currentUser?.id || currentUser?.referralCode;
      await apiClient.post(`/api/follow-ups/${targetAppId}/status`, {
        hrId: myId,
        hrName: currentUser?.name || 'Follow-up HR',
        followUpStatus: newStatus,
        note: followUpNote,
        nextFollowUpDate: nextFollowUpDate
      });
      Alert.alert('Success', 'Follow-up status updated!');
      setSelectedApp(null);
      setFollowUpNote('');
      setNextFollowUpDate('');
      fetchFollowUps();
    } catch (err) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to update follow-up');
    } finally {
      setSavingStatus(false);
    }
  };

  // Derive effective assigned sources for this user (if restricted to specific HRs/Agents)
  const effectiveAssigned = React.useMemo(() => {
    if (Array.isArray(assignedSources) && assignedSources.length > 0) {
      const filtered = assignedSources.map(s => String(s || '').trim().toLowerCase()).filter(s => s && s !== 'all');
      if (filtered.length > 0) return filtered;
      if (assignedSources.includes('all')) return [];
    }
    if (Array.isArray(currentUser?.followUpAssignedSources) && currentUser.followUpAssignedSources.length > 0) {
      const filtered = currentUser.followUpAssignedSources.map(s => String(s || '').trim().toLowerCase()).filter(s => s && s !== 'all');
      if (filtered.length > 0) return filtered;
      if (currentUser.followUpAssignedSources.includes('all')) return [];
    }
    return [];
  }, [assignedSources, currentUser?.followUpAssignedSources]);

  // Scoped applications strictly restricted to assigned sources (if any)
  const scopedApplications = React.useMemo(() => {
    if (effectiveAssigned.length === 0) return applications;
    return applications.filter(a => {
      const hName = String(a.hrName || '').toLowerCase().trim();
      const sName = String(a.sourceName || '').toLowerCase().trim();
      const pName = String(a.partnerName || '').toLowerCase().trim();
      const hCode = String(a.hrCode || '').toLowerCase().trim();
      const refBy = String(a.referredBy || '').toLowerCase().trim();
      return effectiveAssigned.some(target =>
        hName === target || sName === target || pName === target || hCode === target || refBy === target
      );
    });
  }, [applications, effectiveAssigned]);

  // Extract unique HRs & Agents with processing counts
  const sourcesList = React.useMemo(() => {
    // If the server provided sourcesList computed from the complete assigned processing pool, use it directly!
    if (Array.isArray(serverSources) && serverSources.length > 0) {
      if (effectiveAssigned.length > 0) {
        return serverSources.filter(src => {
          const sName = String(src.name || '').toLowerCase().trim();
          const sCode = String(src.code || '').toLowerCase().trim();
          return effectiveAssigned.some(t => t === sName || t === sCode);
        });
      }
      return serverSources;
    }

    const map = {};
    scopedApplications.forEach(a => {
      const name = (a.sourceName || a.hrName || a.referredBy || 'Direct Sourced').trim();
      const type = a.sourceType || (a.isPartnerReferral ? 'Agent' : 'HR');
      const code = a.hrCode || a.referredBy || '';
      const key = `${type}:::${name.toLowerCase()}`;
      if (!map[key]) {
        map[key] = { name, type, code, count: 0 };
      }
      map[key].count += 1;
    });

    if (effectiveAssigned.length > 0) {
      effectiveAssigned.forEach(assignedName => {
        const exists = Object.keys(map).some(k => k.split(':::')[1] === assignedName);
        if (!exists) {
          map[`HR:::${assignedName}`] = {
            name: assignedName.charAt(0).toUpperCase() + assignedName.slice(1),
            type: 'HR',
            code: '',
            count: 0
          };
        }
      });
    }

    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [serverSources, scopedApplications, effectiveAssigned]);

  // Backward compatibility alias
  const hrList = sourcesList;

  const displayTotalCount = counts.total !== undefined ? counts.total : scopedApplications.length;
  const displayUnclaimedCount = counts.unclaimed !== undefined ? counts.unclaimed : scopedApplications.filter(a => !a.followUpAssignedTo).length;

  const filteredApps = scopedApplications.filter(a => {
    // STRICT REQUIREMENT: Only candidates currently in "Processing" are shown in Follow-up!
    // Reject and Select must NOT be shown in Follow-up!
    const s = String(a.status || '').toLowerCase().trim();
    if (s === 'payment pending' || s === 'unpaid') return false;
    if (s.includes('reject') || s.includes('not interest') || s.includes('cancel')) return false;
    if (s.includes('select') || s.includes('join') || s.includes('convert') || s.includes('hire') || s.includes('closed') || s.includes('enroll')) return false;

    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (a.candidateName || '').toLowerCase().includes(q) ||
      (a.candidateMobile || '').includes(q) ||
      (a.jobTitle || '').toLowerCase().includes(q) ||
      (a.companyName || '').toLowerCase().includes(q) ||
      (a.hrName || '').toLowerCase().includes(q) ||
      (a.sourceName || '').toLowerCase().includes(q) ||
      (a.partnerName || '').toLowerCase().includes(q) ||
      (a.referredBy || '').toLowerCase().includes(q) ||
      (a.followUpAssignedName || '').toLowerCase().includes(q);

    const matchesStatus =
      statusFilter === 'all' ||
      String(a.followUpStatus || 'Unclaimed').toLowerCase() === statusFilter.toLowerCase();

    const targetHr = hrFilter.toLowerCase().trim();
    const matchesHr =
      hrFilter === 'all' ||
      String(a.hrName || '').toLowerCase().trim() === targetHr ||
      String(a.sourceName || '').toLowerCase().trim() === targetHr ||
      String(a.partnerName || '').toLowerCase().trim() === targetHr ||
      String(a.hrCode || '').toLowerCase().trim() === targetHr ||
      String(a.referredBy || '').toLowerCase().trim() === targetHr ||
      String(a.followUpAssignedName || '').toLowerCase().trim() === targetHr;

    return matchesSearch && matchesStatus && matchesHr;
  });

  return (
    <View style={styles.container}>
      {/* KPI Stats Bar */}
      <View style={styles.kpiRow}>
        {isHr && (
          <TouchableOpacity
            style={[styles.kpiCard, activeTab === 'my' && styles.kpiCardActiveMy]}
            onPress={() => setActiveTab('my')}
          >
            <Text style={[styles.kpiVal, { color: '#047857' }]}>{counts.myFollowUps}</Text>
            <Text style={styles.kpiLabel}>My Follow-ups</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.kpiCard, activeTab === 'unclaimed' && styles.kpiCardActiveUnclaimed]}
          onPress={() => setActiveTab('unclaimed')}
        >
          <Text style={[styles.kpiVal, { color: '#b45309' }]}>{displayUnclaimedCount}</Text>
          <Text style={styles.kpiLabel}>Unclaimed</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.kpiCard, activeTab === 'all' && styles.kpiCardActiveAll]}
          onPress={() => setActiveTab('all')}
        >
          <Text style={[styles.kpiVal, { color: '#1d4ed8' }]}>{displayTotalCount}</Text>
          <Text style={styles.kpiLabel}>All Leads</Text>
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      <View style={styles.searchWrap}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search candidate name, mobile, job..."
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          returnKeyType="search"
          blurOnSubmit={false}
        />
      </View>

      {/* HR & Agent Source Filter Chips */}
      <View style={{ marginBottom: 10 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 6 }}
        >
          <TouchableOpacity
            style={[
              styles.hrChip,
              hrFilter === 'all' && styles.hrChipActive
            ]}
            onPress={() => setHrFilter('all')}
          >
            <Text style={[styles.hrChipText, hrFilter === 'all' && styles.hrChipTextActive]}>
              👥 All Sources ({displayTotalCount})
            </Text>
          </TouchableOpacity>

          {sourcesList.map((src) => {
            const isSelected = hrFilter.toLowerCase() === src.name.toLowerCase() || (src.code && hrFilter.toLowerCase() === src.code.toLowerCase());
            const isAgent = src.type === 'Agent';
            return (
              <TouchableOpacity
                key={`${src.type}-${src.name}`}
                style={[
                  styles.hrChip,
                  isSelected && (isAgent ? styles.agentChipActive : styles.hrChipActive),
                  !isSelected && isAgent && { borderColor: '#fde68a', backgroundColor: '#fffbeb' }
                ]}
                onPress={() => setHrFilter(isSelected ? 'all' : src.name)}
              >
                <Text style={[
                  styles.hrChipText,
                  isSelected && styles.hrChipTextActive,
                  !isSelected && isAgent && { color: '#b45309' }
                ]}>
                  {isAgent ? '🤝 Agent:' : '👤 HR:'} {src.name} ({src.count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Applications List */}
      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {loading && !refreshing ? (
          <View style={{ padding: 30, alignItems: 'center' }}>
            <ActivityIndicator size="small" color="#059669" />
            <Text style={{ marginTop: 8, color: '#64748b', fontSize: 12 }}>Loading follow-ups...</Text>
          </View>
        ) : filteredApps.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={{ fontSize: 28, textAlign: 'center', marginBottom: 6 }}>🎧</Text>
            <Text style={styles.emptyTitle}>No Applications Found</Text>
            <Text style={styles.emptySub}>
              {activeTab === 'my'
                ? 'You have not claimed any applications yet. Switch to "Unclaimed" to pick candidates.'
                : 'No candidates match your search.'}
            </Text>
          </View>
        ) : (
          filteredApps.map((app) => {
            const isClaimedByMe = Boolean(
              currentUser && (
                app.followUpAssignedTo === currentUser.id ||
                app.followUpAssignedTo === currentUser.referralCode ||
                app.followUpAssignedTo === currentUser._id ||
                (currentUser.name && String(app.followUpAssignedName || '').trim().toLowerCase() === String(currentUser.name).trim().toLowerCase())
              )
            );
            const isClaimedByOther = Boolean(app.followUpAssignedTo && !isClaimedByMe);

            const isClosedCandidate = String(app.status || '').toLowerCase().includes('select') || String(app.status || '').toLowerCase().includes('join') || String(app.status || '').toLowerCase().includes('convert');
            return (
              <View
                key={app.id}
                style={[
                  styles.card,
                  isClaimedByMe && styles.cardClaimedByMe,
                  !app.followUpAssignedTo && styles.cardUnclaimed,
                  isClosedCandidate && { backgroundColor: '#f0fdf4', borderColor: '#86efac', borderWidth: 1.5 }
                ]}
              >
                {/* Header Row */}
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.candidateName}>{app.candidateName}</Text>
                    <Text style={styles.jobText}>
                      💼 {app.jobTitle} • {app.companyName}
                    </Text>
                    {app.isPartnerReferral ? (
                      <Text style={styles.partnerTag}>
                        🤝 Partner Lead: {app.partnerName || 'Agent'}
                      </Text>
                    ) : (
                      app.referredBy ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 4 }}>
                          <Text style={[styles.partnerTag, { backgroundColor: '#fef3c7', color: '#92400e', marginVertical: 0 }]}>
                            👤 HR Ref: {app.hrName || app.referredBy}
                          </Text>
                          <Text style={[
                            styles.partnerTag,
                            {
                              marginVertical: 0,
                              backgroundColor: String(app.status || '').toLowerCase().includes('select') || String(app.status || '').toLowerCase().includes('join')
                                ? '#ecfdf5'
                                : String(app.status || '').toLowerCase().includes('interview')
                                ? '#fef3c7'
                                : String(app.status || '').toLowerCase().includes('reject')
                                ? '#fef2f2'
                                : '#f1f5f9',
                              color: String(app.status || '').toLowerCase().includes('select') || String(app.status || '').toLowerCase().includes('join')
                                ? '#047857'
                                : String(app.status || '').toLowerCase().includes('interview')
                                ? '#b45309'
                                : String(app.status || '').toLowerCase().includes('reject')
                                ? '#b91c1c'
                                : '#334155',
                              fontWeight: '800'
                            }
                          ]}>
                            {String(app.status || '').toLowerCase().includes('select') ? '🎉 ' : '📌 '}HR Status: {app.status || 'Applied'}
                          </Text>
                        </View>
                      ) : null
                    )}
                  </View>

                  {/* Status / Claim Badge */}
                  <View style={{ alignItems: 'flex-end' }}>
                    {app.followUpAssignedTo ? (
                      <View style={[styles.assigneeBadge, isClaimedByMe && styles.assigneeBadgeMy]}>
                        <Text style={[styles.assigneeBadgeText, isClaimedByMe && styles.assigneeBadgeTextMy]}>
                          🎧 {isClaimedByMe ? 'Claimed by You' : app.followUpAssignedName}
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.unclaimedBadge}>
                        <Text style={styles.unclaimedBadgeText}>⚡ Unclaimed Lead</Text>
                      </View>
                    )}
                    {app.followUpStatus && (
                      <Text style={styles.followStatusText}>{app.followUpStatus}</Text>
                    )}
                  </View>
                </View>

                {/* Latest Note */}
                {Array.isArray(app.followUpNotes) && app.followUpNotes.length > 0 && (
                  <View style={styles.noteBox}>
                    <Text style={styles.noteAuthor}>{app.followUpNotes[0].updatedBy}:</Text>
                    <Text style={styles.noteText}>{app.followUpNotes[0].note}</Text>
                    {app.followUpNotes[0].nextDate && (
                      <Text style={styles.noteDate}>⏰ Next: {app.followUpNotes[0].nextDate}</Text>
                    )}
                  </View>
                )}

                {/* Action Buttons Row */}
                <View style={styles.cardActions}>
                  {app.candidateMobile ? (
                    <TouchableOpacity
                      style={styles.callBtn}
                      onPress={() => Linking.openURL(`tel:${app.candidateMobile}`)}
                    >
                      <Text style={styles.callBtnText}>📞 Call {app.candidateMobile}</Text>
                    </TouchableOpacity>
                  ) : null}

                  {/* Claim Button */}
                  {!app.followUpAssignedTo && (
                    <TouchableOpacity
                      style={styles.claimBtn}
                      onPress={() => handleClaim(app)}
                    >
                      <Text style={styles.claimBtnText}>📌 Pick to My Follow-up</Text>
                    </TouchableOpacity>
                  )}

                  {/* Update Status Button */}
                  {(isClaimedByMe || isAdmin) && (
                    <TouchableOpacity
                      style={styles.updateBtn}
                      onPress={() => {
                        setSelectedApp(app);
                        setNewStatus(app.followUpStatus || 'In Follow-up');
                        setFollowUpNote('');
                        setNextFollowUpDate(app.nextFollowUpDate || '');
                      }}
                    >
                      <Text style={styles.updateBtnText}>✏️ Log Status</Text>
                    </TouchableOpacity>
                  )}

                  {/* Release Button */}
                  {(isClaimedByMe || isAdmin) && app.followUpAssignedTo ? (
                    <TouchableOpacity
                      style={styles.releaseBtn}
                      onPress={() => handleRelease(app)}
                    >
                      <Text style={styles.releaseBtnText}>Release</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Modal: Log Status & Notes */}
      <Modal visible={!!selectedApp} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={styles.modalTitle}>Update Follow-up</Text>
              <TouchableOpacity onPress={() => setSelectedApp(null)}>
                <Text style={{ fontSize: 18, color: '#64748b' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 13, color: '#334155', marginBottom: 12, fontWeight: '700' }}>
              Candidate: {selectedApp?.candidateName}
            </Text>

            {/* Quick Status Buttons */}
            <Text style={styles.modalLabel}>Select Follow-up Status:</Text>
            <View style={styles.statusChipsRow}>
              {[
                'In Follow-up',
                'Call Later',
                'Interested',
                'Documents Requested',
                'Ready to Pay',
                'Converted',
                'Not Interested',
              ].map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[styles.statusChip, newStatus === s && styles.statusChipActive]}
                  onPress={() => setNewStatus(s)}
                >
                  <Text style={[styles.statusChipText, newStatus === s && styles.statusChipTextActive]}>
                    {s}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Next Date */}
            <Text style={[styles.modalLabel, { marginTop: 10 }]}>Next Follow-up Date (YYYY-MM-DD):</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. 2026-11-05"
              value={nextFollowUpDate}
              onChangeText={setNextFollowUpDate}
            />

            {/* Notes */}
            <Text style={[styles.modalLabel, { marginTop: 10 }]}>Call Notes & Remarks:</Text>
            <TextInput
              style={[styles.modalInput, { height: 75, textAlignVertical: 'top' }]}
              multiline
              placeholder="Spoke with candidate, details explained..."
              value={followUpNote}
              onChangeText={setFollowUpNote}
            />

            {/* Submit */}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#f1f5f9' }]}
                onPress={() => setSelectedApp(null)}
              >
                <Text style={{ color: '#475569', fontWeight: '700', textAlign: 'center' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: '#059669' }]}
                onPress={handleSaveStatus}
                disabled={savingStatus}
              >
                <Text style={{ color: '#fff', fontWeight: '700', textAlign: 'center' }}>
                  {savingStatus ? 'Saving...' : 'Save Follow-up'}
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
  container: { flex: 1, backgroundColor: '#f8fafc' },
  kpiRow: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  kpiCard: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  kpiCardActiveMy: { borderColor: '#10b981', backgroundColor: '#ecfdf5' },
  kpiCardActiveUnclaimed: { borderColor: '#f59e0b', backgroundColor: '#fffbeb' },
  kpiCardActiveAll: { borderColor: '#3b82f6', backgroundColor: '#eff6ff' },
  kpiVal: { fontSize: 18, fontWeight: '900' },
  kpiLabel: { fontSize: 10, fontWeight: '700', color: '#64748b', marginTop: 2 },
  searchWrap: { paddingHorizontal: 12, paddingTop: 10 },
  searchInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0f172a',
  },
  listContent: { padding: 12, gap: 10 },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 20,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  emptySub: { fontSize: 11, color: '#64748b', textAlign: 'center', marginTop: 4 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  cardClaimedByMe: { borderColor: '#10b981', backgroundColor: '#fcfffd' },
  cardUnclaimed: { borderColor: '#fde68a' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  candidateName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  jobText: { fontSize: 11.5, color: '#475569', marginTop: 2 },
  partnerTag: { fontSize: 10.5, color: '#1d4ed8', fontWeight: '700', marginTop: 2 },
  assigneeBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  assigneeBadgeMy: { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' },
  assigneeBadgeText: { fontSize: 10, fontWeight: '700', color: '#475569' },
  assigneeBadgeTextMy: { color: '#047857' },
  unclaimedBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  unclaimedBadgeText: { fontSize: 10, fontWeight: '800', color: '#b45309' },
  followStatusText: { fontSize: 10, color: '#2563eb', fontWeight: '700', marginTop: 3 },
  noteBox: {
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#3b82f6',
  },
  noteAuthor: { fontSize: 10, fontWeight: '800', color: '#1e40af' },
  noteText: { fontSize: 11, color: '#334155', marginTop: 1 },
  noteDate: { fontSize: 10, color: '#b45309', fontWeight: '700', marginTop: 2 },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
    flexWrap: 'wrap',
  },
  callBtn: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
  },
  callBtnText: { fontSize: 11, fontWeight: '700', color: '#047857' },
  claimBtn: {
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  claimBtnText: { fontSize: 11, fontWeight: '800', color: '#fff' },
  updateBtn: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
  },
  updateBtnText: { fontSize: 11, fontWeight: '700', color: '#1d4ed8' },
  releaseBtn: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  releaseBtnText: { fontSize: 10.5, fontWeight: '600', color: '#64748b' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    maxHeight: '90%',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  modalLabel: { fontSize: 11, fontWeight: '700', color: '#475569', marginBottom: 4 },
  statusChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statusChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statusChipActive: { backgroundColor: '#0284c7', borderColor: '#0284c7' },
  statusChipText: { fontSize: 10.5, fontWeight: '700', color: '#475569' },
  statusChipTextActive: { color: '#fff' },
  modalInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 12,
    color: '#0f172a',
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
  },
  hrChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  hrChipActive: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  agentChipActive: {
    backgroundColor: '#d97706',
    borderColor: '#b45309',
  },
  hrChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  hrChipTextActive: {
    color: '#fff',
  },
});

