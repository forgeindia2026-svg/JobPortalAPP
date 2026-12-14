import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, Image, Modal, ScrollView, StyleSheet } from 'react-native';
import apiClient from '../../services/api';

export const getMonToSatWeekRange = (dateInput = new Date()) => {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return { label: '', shortLabel: '' };
  const day = d.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(d);
  mon.setDate(d.getDate() + diffToMon);
  const sat = new Date(mon);
  sat.setDate(mon.getDate() + 5);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmt = (dt) => `${String(dt.getDate()).padStart(2, '0')} ${months[dt.getMonth()]}`;
  const shortLabel = `${fmt(mon)} - ${fmt(sat)}`;
  return { label: `${shortLabel} ${sat.getFullYear()}`, shortLabel };
};

export default function TeamLeadersCard({ hrStatsList = [], teamLeaders = [], currentUser = null, activeRangeSubtext = 'Showing Today', processFilter = 'all', isAdmin = false, onRefresh = null }) {
  const [showTlHistoryModal, setShowTlHistoryModal] = useState(false);
  const [tlHistoryBranchFilter, setTlHistoryBranchFilter] = useState('all');
  const [globalTlHistory, setGlobalTlHistory] = useState([]);
  const [selectedTlDrilldown, setSelectedTlDrilldown] = useState(null);
  const [busyTlId, setBusyTlId] = useState(null);
  const [localOverrides, setLocalOverrides] = useState({});

  const handleToggleBadge = async (tlId, nextShow) => {
    if (!tlId) return;
    setBusyTlId(tlId);
    setLocalOverrides((prev) => ({ ...prev, [tlId]: { ...(prev[tlId] || {}), showTlBadge: nextShow } }));
    try {
      await apiClient.put(`/api/users/team-leaders/${tlId}/badge`, { showTlBadge: nextShow });
      if (typeof onRefresh === 'function') onRefresh();
    } catch {}
    finally {
      setBusyTlId(null);
    }
  };

  const handleToggleTopPerformer = async (tlId, nextTop) => {
    if (!tlId) return;
    setBusyTlId(tlId);
    setLocalOverrides((prev) => ({ ...prev, [tlId]: { ...(prev[tlId] || {}), showTopPerformerBadge: nextTop } }));
    try {
      await apiClient.put(`/api/users/team-leaders/${tlId}/badge`, { showTopPerformerBadge: nextTop });
      if (typeof onRefresh === 'function') onRefresh();
    } catch {}
    finally {
      setBusyTlId(null);
    }
  };

  useEffect(() => {
    apiClient.get('/api/users/tl-history')
      .then(res => {
        const arr = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
        if (arr.length > 0) setGlobalTlHistory(arr);
      })
      .catch(() => {});
  }, []);

  const currentWeekInfo = getMonToSatWeekRange(new Date());

  const tlLeaderboardStats = useMemo(() => {
    const tlMap = {};
    (hrStatsList || []).forEach(h => {
      if (!h.teamLeaderId && !h.teamLeaderName) return;
      const tlKey = h.teamLeaderId || h.teamLeaderName;
      const rawBranch = String(h.teamLeaderBranch || h.branch || '').trim();
      const normBranch = /bangalore|bengaluru/i.test(rawBranch)
        ? 'Bengaluru'
        : (/krishnagiri/i.test(rawBranch) ? 'Krishnagiri' : (rawBranch || 'Branch'));
      const tn = String(h.teamLeaderName || '').toLowerCase().trim();
      const matchedTlDoc = (teamLeaders || []).find(t => t.id === h.teamLeaderId || String(t.name || '').toLowerCase().trim() === tn);
      const tlProcessType = matchedTlDoc?.processType === 'training'
        ? 'training'
        : (h.teamLeaderProcessType === 'training' ? 'training' : (h.processType === 'training' ? 'training' : 'regular'));
      if (!tlMap[tlKey]) {
        const matchedHrForPhoto = tn ? (hrStatsList || []).find(x => {
          const xn = String(x.name || '').toLowerCase().trim();
          return x.profilePhoto && (xn === tn || xn.startsWith(tn + ' ') || tn.startsWith(xn + ' '));
        }) : null;
        const realTlId = matchedTlDoc?.id || (String(tlKey).startsWith('tl_') ? tlKey : '');
        const override = realTlId ? localOverrides[realTlId] : null;
        const baseShowBadge = matchedTlDoc ? (matchedTlDoc.showTlBadge !== false) : (h.teamLeaderShowBadge !== false);
        const baseTopPerformer = matchedTlDoc ? Boolean(matchedTlDoc.showTopPerformerBadge) : Boolean(h.teamLeaderTopPerformer);
        tlMap[tlKey] = {
          id: tlKey,
          realTlId,
          name: h.teamLeaderName || matchedTlDoc?.name || 'Team Leader',
          branch: normBranch,
          processType: tlProcessType,
          photo: h.teamLeaderPhoto || matchedTlDoc?.profilePhoto || matchedHrForPhoto?.profilePhoto || '',
          showTlBadge: override?.showTlBadge !== undefined ? override.showTlBadge : baseShowBadge,
          showTopPerformerBadge: override?.showTopPerformerBadge !== undefined ? override.showTopPerformerBadge : baseTopPerformer,
          hrCount: 0,
          totalSourced: 0,
          totalClosed: 0,
          members: [],
          isMyTl: Boolean(currentUser && String(h.teamLeaderId || '') === String(currentUser?.teamLeaderId || ''))
        };
      }
      if (currentUser && String(h.referralCode || '').toLowerCase() === String(currentUser?.referralCode || '').toLowerCase()) {
        tlMap[tlKey].isMyTl = true;
      }
      tlMap[tlKey].hrCount += 1;
      tlMap[tlKey].totalSourced += Number(h.totalSourced || 0);
      tlMap[tlKey].totalClosed += Number(h.totalClosed || 0);
      tlMap[tlKey].members.push({
        id: h.id || h.referralCode,
        name: h.name || 'HR',
        referralCode: h.referralCode || '',
        totalSourced: Number(h.totalSourced || 0),
        totalClosed: Number(h.totalClosed || 0),
      });
    });
    return Object.values(tlMap)
      .filter(tl => {
        if (!processFilter || processFilter === 'all') return true;
        return (tl.processType || 'regular') === processFilter;
      })
      .sort((a, b) => b.totalSourced - a.totalSourced || b.hrCount - a.hrCount);
  }, [hrStatsList, teamLeaders, currentUser, processFilter, localOverrides]);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <Text style={styles.title}>
            👑 Team Leaders <Text style={styles.countPill}>({tlLeaderboardStats.length} Active)</Text>
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <View style={styles.weekBadge}>
              <Text style={styles.weekBadgeText}>📅 {currentWeekInfo.shortLabel} (Mon–Sat)</Text>
            </View>
            <TouchableOpacity onPress={() => setShowTlHistoryModal(true)} style={styles.histBtn}>
              <Text style={styles.histBtnText}>🕒 TL History →</Text>
            </TouchableOpacity>
          </View>
        </View>
        <Text style={styles.sub}>Active Team Leaders by Branch • {activeRangeSubtext}</Text>
      </View>

      {tlLeaderboardStats.length === 0 ? (
        <Text style={{ textAlign: 'center', color: '#94a3b8', fontSize: 12, paddingVertical: 14 }}>
          No Team Leaders assigned for this week yet.
        </Text>
      ) : (
        tlLeaderboardStats.map((tl, idx) => {
          const rowBg = idx === 0 ? '#2563eb' : idx === 1 ? '#7c3aed' : idx === 2 ? '#059669' : '#1e293b';
          return (
            <TouchableOpacity
              key={tl.id || idx}
              activeOpacity={0.85}
              onPress={() => setSelectedTlDrilldown(tl)}
              style={[
                styles.row,
                {
                  backgroundColor: rowBg,
                  borderColor: tl.isMyTl ? '#facc15' : 'rgba(255, 255, 255, 0.25)',
                  borderWidth: tl.isMyTl ? 2 : 1,
                }
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <View style={[styles.avatarCircle, { borderColor: '#facc15' }]}>
                  {tl.photo ? (
                    <Image source={{ uri: tl.photo }} style={{ width: '100%', height: '100%', borderRadius: 22 }} />
                  ) : (
                    <Text style={[styles.avatarText, { color: rowBg }]}>
                      {(tl.name || 'TL').substring(0, 2).toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={styles.tlName}>{tl.name}</Text>
                    {tl.showTlBadge !== false && (
                      <View style={styles.yourTlBadge}>
                        <Text style={styles.yourTlText}>👑 TL</Text>
                      </View>
                    )}
                    {tl.showTopPerformerBadge && (
                      <View style={[styles.yourTlBadge, { backgroundColor: '#f59e0b', borderWidth: 1, borderColor: '#fef08a' }]}>
                        <Text style={[styles.yourTlText, { color: '#451a03' }]}>🌟 Top Performer</Text>
                      </View>
                    )}
                    {tl.isMyTl && (
                      <View style={[styles.yourTlBadge, { backgroundColor: '#10b981' }]}>
                        <Text style={[styles.yourTlText, { color: '#ffffff' }]}>★ Your TL</Text>
                      </View>
                    )}
                  </View>
                  {isAdmin && tl.realTlId ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
                      <TouchableOpacity
                        disabled={busyTlId === tl.realTlId}
                        onPress={() => handleToggleBadge(tl.realTlId, !(tl.showTlBadge !== false))}
                        style={{
                          paddingHorizontal: 7,
                          paddingVertical: 2,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: tl.showTlBadge !== false ? '#facc15' : 'rgba(255,255,255,0.35)',
                          backgroundColor: tl.showTlBadge !== false ? 'rgba(250, 204, 21, 0.25)' : 'rgba(15, 23, 42, 0.45)',
                        }}
                      >
                        <Text style={{ fontSize: 9.5, fontWeight: '800', color: tl.showTlBadge !== false ? '#fef08a' : '#cbd5e1' }}>
                          {tl.showTlBadge !== false ? '👑 TL: ON' : 'TL: OFF'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={busyTlId === tl.realTlId}
                        onPress={() => handleToggleTopPerformer(tl.realTlId, !tl.showTopPerformerBadge)}
                        style={{
                          paddingHorizontal: 7,
                          paddingVertical: 2,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: tl.showTopPerformerBadge ? '#fbbf24' : 'rgba(255,255,255,0.35)',
                          backgroundColor: tl.showTopPerformerBadge ? 'rgba(245, 158, 11, 0.35)' : 'rgba(15, 23, 42, 0.45)',
                        }}
                      >
                        <Text style={{ fontSize: 9.5, fontWeight: '800', color: tl.showTopPerformerBadge ? '#fef3c7' : '#cbd5e1' }}>
                          {tl.showTopPerformerBadge ? '🌟 Top Performer: ON' : '🌟 Top Performer: OFF'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                    <View style={styles.branchPill}>
                      <Text style={styles.branchPillText}>📍 {tl.branch}</Text>
                    </View>
                    <View style={[styles.branchPill, tl.processType === 'training' && { backgroundColor: 'rgba(250, 204, 21, 0.28)' }]}>
                      <Text style={[styles.branchPillText, tl.processType === 'training' && { color: '#fef08a' }]}>
                        {tl.processType === 'training' ? '🎓 Training' : '💼 Regular'}
                      </Text>
                    </View>
                    <Text style={styles.hrMeta}>👥 {tl.hrCount} HRs • 🏆 {tl.totalClosed} Closed</Text>
                  </View>
                </View>
              </View>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreVal}>{tl.totalSourced}</Text>
                <Text style={styles.scoreLbl}>APPLIED</Text>
              </View>
            </TouchableOpacity>
          );
        })
      )}

      {/* Weekly TL History Modal */}
      <Modal
        visible={showTlHistoryModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowTlHistoryModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.65)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#ffffff', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '85%', padding: 18 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={{ fontSize: 16, fontWeight: '900', color: '#0f172a' }}>🕒 Team Leaders History (Mon–Sat)</Text>
                <Text style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>Last week & past weekly Team Leaders</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowTlHistoryModal(false)}
                style={{ backgroundColor: '#f1f5f9', width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontWeight: '800', color: '#475569' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              {[
                { id: 'all', label: '🌐 All' },
                { id: 'Bengaluru', label: '📍 Bengaluru' },
                { id: 'Krishnagiri', label: '📍 Krishnagiri' }
              ].map(tab => (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setTlHistoryBranchFilter(tab.id)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 16,
                    backgroundColor: tlHistoryBranchFilter === tab.id ? '#1e3a8a' : '#f1f5f9',
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: tlHistoryBranchFilter === tab.id ? '#ffffff' : '#334155' }}>
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {(() => {
                const lastWeekDate = new Date();
                lastWeekDate.setDate(lastWeekDate.getDate() - 7);
                const lastWeekInfo = getMonToSatWeekRange(lastWeekDate);

                const fallbackLastWeek = [
                  {
                    id: 'tlh_lastweek_blr_dhanush',
                    teamLeaderName: 'Dhanush',
                    branch: 'Bengaluru',
                    photo: 'https://res.cloudinary.com/giteeaam/image/upload/v1794899566/offer_letters/xqc64ozix6oj7gcfhxhl.jpg',
                    weekRange: lastWeekInfo.label
                  },
                  {
                    id: 'tlh_lastweek_kg_priya',
                    teamLeaderName: 'Priyadharshini',
                    branch: 'Krishnagiri',
                    photo: 'https://res.cloudinary.com/giteeaam/image/upload/v1791957544/ykmcj9ctroy3lou4qb2n.jpg',
                    weekRange: lastWeekInfo.label
                  }
                ];

                const rawHist = globalTlHistory.length > 0 ? globalTlHistory : fallbackLastWeek;
                const filteredHist = rawHist.filter(item => {
                  if (tlHistoryBranchFilter === 'all') return true;
                  return String(item.branch || '').toLowerCase().includes(tlHistoryBranchFilter.toLowerCase());
                });
                const lastWeekItems = filteredHist.filter(item => item.weekRange === lastWeekInfo.label);
                const olderItems = filteredHist.filter(item => item.weekRange !== lastWeekInfo.label);

                const curItems = tlLeaderboardStats
                  .filter(t => tlHistoryBranchFilter === 'all' || String(t.branch || '').toLowerCase().includes(tlHistoryBranchFilter.toLowerCase()))
                  .map(t => ({
                    teamLeaderName: t.name,
                    branch: t.branch,
                    photo: t.photo,
                    weekRange: currentWeekInfo.label
                  }));

                const renderMobHistRow = (item, idx, isCurrent) => {
                  const isBlr = /bengaluru|bangalore/i.test(item.branch || '');
                  const bg = isCurrent ? '#2563eb' : (isBlr ? '#7c3aed' : '#059669');
                  return (
                    <View key={item.id || idx} style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: bg,
                      borderRadius: 14,
                      padding: 10,
                      marginBottom: 8
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}>
                        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#ffffff', borderWidth: 1.5, borderColor: '#facc15', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                          {item.photo ? (
                            <Image source={{ uri: item.photo }} style={{ width: '100%', height: '100%' }} />
                          ) : (
                            <Text style={{ fontWeight: '900', color: bg }}>{(item.teamLeaderName || 'TL').charAt(0).toUpperCase()}</Text>
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#ffffff' }}>👑 {item.teamLeaderName}</Text>
                          <Text style={{ fontSize: 10.5, fontWeight: '700', color: '#fef08a', marginTop: 2 }}>
                            📍 {item.branch} • 📅 {item.weekRange}
                          </Text>
                        </View>
                      </View>
                      <View style={{ backgroundColor: isCurrent ? '#facc15' : 'rgba(255,255,255,0.22)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                        <Text style={{ fontSize: 9, fontWeight: '900', color: isCurrent ? '#0f172a' : '#ffffff' }}>
                          {isCurrent ? 'ACTIVE' : 'PAST'}
                        </Text>
                      </View>
                    </View>
                  );
                };

                return (
                  <View style={{ paddingBottom: 20 }}>
                    {curItems.length > 0 && (
                      <View style={{ marginBottom: 12 }}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#1d4ed8', marginBottom: 6 }}>
                          ⚡ THIS WEEK ({currentWeekInfo.label})
                        </Text>
                        {curItems.map((it, i) => renderMobHistRow(it, i, true))}
                      </View>
                    )}

                    <View style={{ marginBottom: 12 }}>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#7c3aed', marginBottom: 6 }}>
                        🔥 LAST WEEK TEAM LEADERS ({lastWeekInfo.label})
                      </Text>
                      {lastWeekItems.length > 0 ? (
                        lastWeekItems.map((it, i) => renderMobHistRow(it, i, false))
                      ) : (
                        <Text style={{ fontSize: 12, color: '#64748b', textAlign: 'center', paddingVertical: 10 }}>
                          No records for Last Week in this branch.
                        </Text>
                      )}
                    </View>

                    {olderItems.length > 0 && (
                      <View>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#475569', marginBottom: 6 }}>
                          📜 EARLIER WEEKS HISTORY
                        </Text>
                        {olderItems.map((it, i) => renderMobHistRow(it, i, false))}
                      </View>
                    )}
                  </View>
                );
              })()}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Team Leader Team HRs Drilldown Modal */}
      <Modal
        visible={!!selectedTlDrilldown}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedTlDrilldown(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.65)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#ffffff', borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '80%', padding: 18 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={{ fontSize: 17, fontWeight: '900', color: '#0f172a' }}>
                  👑 {selectedTlDrilldown?.name} (TL)
                </Text>
                <Text style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                  📍 {selectedTlDrilldown?.branch} • 👥 {selectedTlDrilldown?.hrCount || 0} HRs • {selectedTlDrilldown?.totalSourced || 0} Applied • 🏆 {selectedTlDrilldown?.totalClosed || 0} Closed
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setSelectedTlDrilldown(null)}
                style={{ backgroundColor: '#f1f5f9', width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ fontWeight: '800', color: '#475569' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {(selectedTlDrilldown?.members || [])
                .slice()
                .sort((a, b) => b.totalSourced - a.totalSourced)
                .map((m, idx) => (
                  <View
                    key={m.id || idx}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 10,
                      paddingHorizontal: 12,
                      backgroundColor: '#f8fafc',
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: '#e2e8f0',
                      marginBottom: 8,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: '#0f172a' }}>{m.name}</Text>
                      {!!m.referralCode && (
                        <Text style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{m.referralCode}</Text>
                      )}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <View style={{ backgroundColor: '#dbeafe', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#1d4ed8' }}>{m.totalSourced} Applied</Text>
                      </View>
                      <View style={{ backgroundColor: '#dcfce7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: '#15803d' }}>{m.totalClosed} Closed</Text>
                      </View>
                    </View>
                  </View>
                ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  header: {
    marginBottom: 10,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  countPill: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  sub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 4,
  },
  weekBadge: {
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fcd34d',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  weekBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400e',
  },
  histBtn: {
    backgroundColor: '#1e3a8a',
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  histBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ffffff',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    marginBottom: 8,
    elevation: 3,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '900',
  },
  tlName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  yourTlBadge: {
    backgroundColor: '#facc15',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  yourTlText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#0f172a',
  },
  branchPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  branchPillText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  hrMeta: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.95)',
  },
  scoreBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignItems: 'center',
    minWidth: 50,
    marginLeft: 8,
  },
  scoreVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#ffffff',
    lineHeight: 18,
  },
  scoreLbl: {
    fontSize: 8.5,
    fontWeight: '800',
    color: 'rgba(255, 255, 255, 0.95)',
    textTransform: 'uppercase',
  },
});
