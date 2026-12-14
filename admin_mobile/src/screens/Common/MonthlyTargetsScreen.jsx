import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import api from '../../services/api';
import HrAdvertisementBanner from '../../components/common/HrAdvertisementBanner';

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(monthStr, delta) {
  const [y, m] = String(monthStr || '').split('-').map(Number);
  if (!y || !m) return getCurrentMonth();
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthStr) {
  const [y, m] = String(monthStr || '').split('-').map(Number);
  if (!y || !m) return monthStr;
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function resolveMobileLogoUri(logo) {
  if (!logo) return null;
  let clean = String(logo);
  if (clean.includes('mahindra_finance.svg')) clean = '/logos/mahindra_finance.png';
  if (clean.toLowerCase().endsWith('.svg')) return null; // RN Image doesn't render SVG directly
  if (clean.startsWith('http')) return clean;
  if (clean.startsWith('/')) return `https://recruitpro-fic.vercel.app${clean}`;
  return `https://recruitpro-fic.vercel.app/${clean}`;
}

function BankThumb({ logo, bankName }) {
  const uri = resolveMobileLogoUri(logo);
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: 28, height: 22, borderRadius: 4, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0' }}
        resizeMode="contain"
      />
    );
  }
  const abbr = String(bankName || 'BK').split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase();
  return (
    <View style={{ width: 28, height: 22, borderRadius: 4, backgroundColor: '#0f296b', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fde047', fontSize: 9, fontWeight: '900' }}>{abbr}</Text>
    </View>
  );
}

export default function MonthlyTargetsScreen({ currentUser, userRole = 'hr', onBack }) {
  const isAdmin = userRole === 'admin' || currentUser?.role === 'admin';
  const [month, setMonth] = useState(getCurrentMonth);
  const [innerTab, setInnerTab] = useState('poster'); // 'poster' | 'jobs' | 'hrs'
  const [selectedPosterHrId, setSelectedPosterHrId] = useState('ALL');
  const [posterScope, setPosterScope] = useState('auto'); // 'auto' | 'personal' | 'team'
  const [selectedBank, setSelectedBank] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [data, setData] = useState({
    banks: [],
    jobs: [],
    posterRows: [],
    hrs: [],
    myTarget: null,
    title: 'THIS MONTH TARGET',
    subtitle: "Let's Hit Our Goal Together!",
    posterDeadline: '31 DEC',
    posterRewardTitle: 'Goa Trip!',
    posterRewardSubtitle: 'for Our Winning Team',
    posterFooterText: "Let's Rock This Month!",
    minTargetClosers: 24,
    totalJobsCount: 0,
    totalConfiguredJobTargets: 0,
    totalPosterTarget: 0,
    totalMonthApplied: 0,
    totalMonthClosed: 0,
  });

  const [posterMeta, setPosterMeta] = useState({
    title: 'THIS MONTH TARGET',
    subtitle: "Let's Hit Our Goal Together!",
    posterDeadline: '31 DEC',
    posterRewardTitle: 'Goa Trip!',
    posterRewardSubtitle: 'for Our Winning Team',
    posterFooterText: "Let's Rock This Month!",
    minTargetClosers: 24,
  });

  const [jobDrafts, setJobDrafts] = useState({});
  const [hrPosterDrafts, setHrPosterDrafts] = useState({});
  const [hrDrafts, setHrDrafts] = useState({});

  const loadData = useCallback(async (targetMonth = month, targetHrId = selectedPosterHrId) => {
    try {
      setLoading(true);
      let hrParam = '';
      if (!isAdmin) {
        hrParam = `&hrId=${encodeURIComponent(currentUser?.id || currentUser?.referralCode || '')}`;
      } else if (targetHrId && targetHrId !== 'ALL') {
        hrParam = `&hrId=${encodeURIComponent(targetHrId)}`;
      }
      const res = await api.get(`/api/monthly-targets?month=${encodeURIComponent(targetMonth)}${hrParam}`);
      const json = res?.data || {};
      setData(json);
      setPosterMeta({
        title: json.title || 'THIS MONTH TARGET',
        subtitle: json.subtitle || "Let's Hit Our Goal Together!",
        posterDeadline: json.posterDeadline || '31 DEC',
        posterRewardTitle: json.posterRewardTitle || 'Goa Trip!',
        posterRewardSubtitle: json.posterRewardSubtitle || 'for Our Winning Team',
        posterFooterText: json.posterFooterText || "Let's Rock This Month!",
        minTargetClosers: Number(json.minTargetClosers || 24),
      });

      const jD = {};
      const hPD = {};
      (json.jobs || []).forEach((j) => {
        jD[j.jobId] = {
          targetCount: String(j.targetCount ?? 0),
          displayLabel: j.displayLabel || `${j.bankName} (${j.jobTitle})`,
          showInPoster: j.showInPoster !== false,
          rewardText: j.rewardText || '',
          note: j.note || '',
        };
        hPD[j.jobId] = {
          targetCount: String(j.myTargetCount ?? j.targetCount ?? 0),
          displayLabel: j.displayLabel || `${j.bankName} (${j.jobTitle})`,
          showInPoster: j.myShowInPoster !== false,
        };
      });
      setJobDrafts(jD);
      setHrPosterDrafts(hPD);

      const hD = {};
      (json.hrs || []).forEach((h) => {
        hD[h.hrId] = {
          overallTarget: String(h.overallTarget ?? 0),
          candidateTarget: String(h.candidateTarget ?? 0),
          note: h.note || '',
          jobOverrides: h.jobOverrides || {},
        };
      });
      setHrDrafts(hD);
    } catch (err) {
      console.warn('Error loading monthly targets:', err?.message || err);
    } finally {
      setLoading(false);
    }
  }, [month, selectedPosterHrId, isAdmin, currentUser?.id, currentUser?.referralCode]);

  useEffect(() => {
    loadData(month, selectedPosterHrId);
  }, [loadData, month, selectedPosterHrId]);

  const handleSaveSelectedHrPoster = async (resetToGlobal = false) => {
    if (!selectedPosterHrId || selectedPosterHrId === 'ALL') return;
    const hrObj = (data.hrs || []).find((h) => String(h.hrId) === String(selectedPosterHrId));
    try {
      setSaving(true);
      const jobOverrides = {};
      const jobVisibilityOverrides = {};
      if (!resetToGlobal) {
        (data.jobs || []).forEach((j) => {
          const d = hrPosterDrafts[j.jobId] || {};
          jobOverrides[j.jobId] = Math.max(0, Number(d.targetCount ?? j.targetCount ?? 0));
          jobVisibilityOverrides[j.jobId] = d.showInPoster !== false;
        });
      }
      await api.put('/api/monthly-targets/hrs', {
        month,
        updates: [{ hrId: selectedPosterHrId, jobOverrides, jobVisibilityOverrides }],
      });
      Alert.alert(
        'Saved',
        resetToGlobal
          ? `Reset ${hrObj?.name || 'HR'} to All HRs default!`
          : `Saved custom Poster targets for ${hrObj?.name || 'HR'}!`
      );
      await loadData(month, selectedPosterHrId);
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || 'Failed to save HR poster.');
    } finally {
      setSaving(false);
    }
  };

  const filteredBanks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data.banks || [])
      .filter((b) => selectedBank === 'ALL' || b.bankName === selectedBank)
      .map((b) => ({
        ...b,
        jobs: (b.jobs || []).filter(
          (j) =>
            !q ||
            j.jobTitle.toLowerCase().includes(q) ||
            j.bankName.toLowerCase().includes(q)
        ),
      }))
      .filter((b) => b.jobs.length > 0);
  }, [data.banks, selectedBank, search]);

  const handleSaveJob = async (jobIds, label, includeMeta = false) => {
    try {
      setSaving(true);
      const updates = jobIds.map((jobId) => ({
        jobId,
        targetCount: Number(jobDrafts[jobId]?.targetCount || 0),
        displayLabel: jobDrafts[jobId]?.displayLabel,
        showInPoster: jobDrafts[jobId]?.showInPoster !== false,
        rewardText: jobDrafts[jobId]?.rewardText || '',
        note: jobDrafts[jobId]?.note || '',
      }));
      await api.put('/api/monthly-targets/jobs', { month, updates });
      if (includeMeta) {
        await api.put('/api/monthly-targets/meta', { month, ...posterMeta });
      }
      Alert.alert('Saved', `${label} saved for ${formatMonthLabel(month)}!`);
      await loadData(month);
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || 'Failed to save job targets.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHr = async (hrIds, label) => {
    try {
      setSaving(true);
      const updates = hrIds.map((hrId) => ({
        hrId,
        overallTarget: Number(hrDrafts[hrId]?.overallTarget || 0),
        candidateTarget: Number(hrDrafts[hrId]?.candidateTarget || 0),
        note: hrDrafts[hrId]?.note || '',
        jobOverrides: hrDrafts[hrId]?.jobOverrides || {},
      }));
      await api.put('/api/monthly-targets/hrs', { month, updates });
      Alert.alert('Saved', `${label} saved for ${formatMonthLabel(month)}!`);
      await loadData(month);
    } catch (err) {
      Alert.alert('Error', err?.response?.data?.error || 'Failed to save HR targets.');
    } finally {
      setSaving(false);
    }
  };

  const usePersonalHrView = !isAdmin && (posterScope === 'personal' || (posterScope === 'auto' && data.selectedHrHasCustomPoster));
  const selectedAdminHrObj = isAdmin && selectedPosterHrId !== 'ALL'
    ? (data.hrs || []).find((h) => String(h.hrId) === String(selectedPosterHrId)) || null
    : null;
  const isParticularAdminHr = Boolean(selectedAdminHrObj);

  const posterRows = isAdmin
    ? (data.jobs || [])
    : usePersonalHrView
      ? (data.myPosterRows || data.jobs || [])
      : (data.posterRows || data.jobs || []);

  const totalPosterTarget = posterRows.reduce((sum, r) => {
    if (isAdmin) {
      const d = isParticularAdminHr ? hrPosterDrafts[r.jobId] : jobDrafts[r.jobId];
      const defVis = isParticularAdminHr ? (r.myShowInPoster !== false) : (r.showInPoster !== false);
      const inc = d?.showInPoster !== undefined ? d.showInPoster : defVis;
      const val = d?.targetCount ?? (isParticularAdminHr ? r.myTargetCount : r.targetCount) ?? 0;
      return inc ? sum + Number(val || 0) : sum;
    }
    const val = usePersonalHrView ? (r.myTargetCount ?? r.targetCount ?? 0) : (r.targetCount ?? 0);
    return sum + Number(val || 0);
  }, 0);

  const myTarget = data.myTarget;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Top Bar */}
      <View style={styles.topRow}>
        {onBack ? (
          <TouchableOpacity style={styles.backBtn} onPress={onBack}>
            <Text style={styles.backBtnText}>← Overview</Text>
          </TouchableOpacity>
        ) : <View />}

        <View style={styles.monthBar}>
          <TouchableOpacity style={styles.monthArrow} onPress={() => setMonth(shiftMonth(month, -1))}>
            <Text style={styles.monthArrowText}>‹</Text>
          </TouchableOpacity>
          <Text style={styles.monthLabel}>📅 {formatMonthLabel(month)}</Text>
          <TouchableOpacity style={styles.monthArrow} onPress={() => setMonth(shiftMonth(month, 1))}>
            <Text style={styles.monthArrowText}>›</Text>
          </TouchableOpacity>
        </View>
      </View>

      {!isAdmin && <HrAdvertisementBanner currentUser={currentUser} disablePopup />}

      {/* Switcher */}
      <View style={styles.switchRow}>
        <TouchableOpacity
          style={[styles.switchBtn, innerTab === 'poster' && styles.switchBtnActiveRed]}
          onPress={() => setInnerTab('poster')}
        >
          <Text style={[styles.switchText, innerTab === 'poster' && styles.switchTextActiveRed]}>
            🎯 Poster ({posterRows.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.switchBtn, innerTab === 'jobs' && styles.switchBtnActive]}
          onPress={() => setInnerTab('jobs')}
        >
          <Text style={[styles.switchText, innerTab === 'jobs' && styles.switchTextActive]}>
            🏦 Banks ({(data.banks || []).length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.switchBtn, innerTab === 'hrs' && styles.switchBtnActivePurple]}
          onPress={() => setInnerTab('hrs')}
        >
          <Text style={[styles.switchText, innerTab === 'hrs' && styles.switchTextActivePurple]}>
            👥 HRs ({(data.hrs || []).length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#2563eb" style={{ marginTop: 30 }} />
      ) : innerTab === 'poster' ? (
        <View>
          {isAdmin ? (
            <View style={styles.metaEditorCard}>
              <Text style={styles.metaEditorTitle}>👤 Select HR Name (Poster Target For)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 4 }}>
                <TouchableOpacity
                  style={[styles.pill, selectedPosterHrId === 'ALL' && { backgroundColor: '#0f296b', borderColor: '#0f296b' }]}
                  onPress={() => setSelectedPosterHrId('ALL')}
                >
                  <Text style={[styles.pillText, selectedPosterHrId === 'ALL' && { color: '#fff' }]}>
                    🌐 All HRs (Common)
                  </Text>
                </TouchableOpacity>
                {(data.hrs || []).map((h) => {
                  const active = String(selectedPosterHrId) === String(h.hrId);
                  return (
                    <TouchableOpacity
                      key={h.hrId}
                      style={[styles.pill, active && { backgroundColor: '#7c3aed', borderColor: '#7c3aed' }]}
                      onPress={() => setSelectedPosterHrId(h.hrId)}
                    >
                      <Text style={[styles.pillText, active && { color: '#fff' }]}>
                        👤 {h.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {!isParticularAdminHr && (
                <View style={styles.metaGridRow}>
                  <TextInput
                    style={[styles.numInput, { flex: 1 }]}
                    value={posterMeta.posterDeadline}
                    onChangeText={(v) => setPosterMeta((p) => ({ ...p, posterDeadline: v }))}
                    placeholder="Deadline (e.g. 31 DEC)"
                  />
                  <TextInput
                    style={[styles.numInput, { flex: 1 }]}
                    value={posterMeta.posterRewardTitle}
                    onChangeText={(v) => setPosterMeta((p) => ({ ...p, posterRewardTitle: v }))}
                    placeholder="Reward (e.g. Goa Trip!)"
                  />
                  <TextInput
                    style={[styles.numInput, { flex: 0.65 }]}
                    keyboardType="numeric"
                    value={String(posterMeta.minTargetClosers ?? 24)}
                    onChangeText={(v) => setPosterMeta((p) => ({ ...p, minTargetClosers: Number(v || 24) }))}
                    placeholder="Min 24"
                  />
                </View>
              )}

              <View style={{ flexDirection: 'row', gap: 8 }}>
                {isParticularAdminHr && (
                  <TouchableOpacity
                    style={{ flex: 0.7, backgroundColor: '#f1f5f9', paddingVertical: 9, borderRadius: 9, alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1' }}
                    disabled={saving}
                    onPress={() => handleSaveSelectedHrPoster(true)}
                  >
                    <Text style={{ color: '#475569', fontWeight: '800', fontSize: 11.5 }}>Reset</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.savePosterTopBtn, { flex: 1.5 }, isParticularAdminHr && { backgroundColor: '#7c3aed' }]}
                  disabled={saving}
                  onPress={() =>
                    isParticularAdminHr
                      ? handleSaveSelectedHrPoster(false)
                      : handleSaveJob((data.jobs || []).map((j) => j.jobId), 'Poster & all job targets', true)
                  }
                >
                  <Text style={{ color: '#fff', fontWeight: '900', fontSize: 12 }}>
                    {saving ? 'Saving...' : isParticularAdminHr ? `💾 Save for ${selectedAdminHrObj.name}` : '💾 Save Poster & All Target Numbers'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
              <TouchableOpacity
                style={[styles.pill, { flex: 1, alignItems: 'center', marginRight: 0 }, usePersonalHrView && { backgroundColor: '#7c3aed', borderColor: '#7c3aed' }]}
                onPress={() => setPosterScope('personal')}
              >
                <Text style={[styles.pillText, usePersonalHrView && { color: '#fff' }]}>👤 My Target Poster</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.pill, { flex: 1, alignItems: 'center', marginRight: 0 }, !usePersonalHrView && { backgroundColor: '#0f296b', borderColor: '#0f296b' }]}
                onPress={() => setPosterScope('team')}
              >
                <Text style={[styles.pillText, !usePersonalHrView && { color: '#fff' }]}>🌐 Common Team</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* EXACT POSTER CARD */}
          <View style={styles.posterOuter}>
            <View style={styles.posterTopBrand}>
              <Text style={styles.posterBrandName}>FORGE INDIA CONNECT PVT LTD</Text>
              <Text style={styles.posterBrandSub}>IT SOLUTIONS • BPO SERVICES • BANK RECRUITMENT</Text>
            </View>

            <View style={styles.posterRibbon}>
              <Text style={styles.posterRibbonTitle}>📣 {posterMeta.title || 'THIS MONTH TARGET'} 🎯</Text>
              <View style={styles.posterRibbonSubPill}>
                <Text style={styles.posterRibbonSubText}>{posterMeta.subtitle || "Let's Hit Our Goal Together!"}</Text>
              </View>
              {(isParticularAdminHr || usePersonalHrView) && (
                <View style={{ marginTop: 6, backgroundColor: '#0f172a', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, borderWidth: 1, borderColor: '#fde047' }}>
                  <Text style={{ color: '#fde047', fontSize: 10.5, fontWeight: '900' }}>
                    👤 TARGET FOR: {isParticularAdminHr ? `${selectedAdminHrObj.name} (${selectedAdminHrObj.referralCode || ''})` : `${currentUser?.name || 'You'} (${currentUser?.referralCode || ''})`}
                  </Text>
                </View>
              )}
            </View>

            {/* Deadline & Goa Callouts */}
            <View style={styles.calloutRow}>
              <View style={styles.deadlineBox}>
                <Text style={styles.deadlineHead}>TARGET DEADLINE</Text>
                <Text style={styles.deadlineVal}>{posterMeta.posterDeadline || '31 DEC'}</Text>
              </View>
              <View style={styles.rewardBox}>
                <Text style={styles.rewardTitle}>🏖️ {posterMeta.posterRewardTitle || 'Goa Trip!'}</Text>
                <Text style={styles.rewardSub}>{posterMeta.posterRewardSubtitle || 'for Our Winning Team'}</Text>
              </View>
            </View>

            <View style={{ marginHorizontal: 12, marginTop: 8, backgroundColor: '#059669', borderRadius: 12, borderWidth: 2, borderColor: '#fde047', paddingVertical: 6, alignItems: 'center' }}>
              <Text style={{ color: '#fef08a', fontSize: 13, fontWeight: '900' }}>
                🔥 Minimum Target : {posterMeta.minTargetClosers || 24} Closers
              </Text>
            </View>

            {/* Table */}
            <View style={styles.posterTableWrap}>
              <View style={styles.posterTableHead}>
                <Text style={[styles.thText, { width: 34, textAlign: 'center' }]}>S.No</Text>
                <Text style={[styles.thText, { flex: 1 }]}>Bank / Role</Text>
                <Text style={[styles.thText, { width: isAdmin ? 68 : 58, textAlign: 'center' }]}>Target</Text>
              </View>

              {posterRows.map((row, idx) => {
                const draft = isAdmin
                  ? (isParticularAdminHr ? (hrPosterDrafts[row.jobId] || {}) : (jobDrafts[row.jobId] || {}))
                  : {};
                const included = isAdmin ? (draft.showInPoster !== false) : true;
                const val = isAdmin
                  ? (draft.targetCount ?? String((isParticularAdminHr ? row.myTargetCount : row.targetCount) || 0))
                  : String((usePersonalHrView ? row.myTargetCount : row.targetCount) || 0);
                const closedCount = (isParticularAdminHr || usePersonalHrView) ? (row.myClosedCount || 0) : (row.teamClosedCount || 0);
                const appliedCount = (isParticularAdminHr || usePersonalHrView) ? (row.myAppliedCount || 0) : (row.teamAppliedCount || 0);
                const setRowDraft = (updater) => {
                  if (isParticularAdminHr) {
                    setHrPosterDrafts((p) => ({ ...p, [row.jobId]: updater(p[row.jobId] || {}) }));
                  } else {
                    setJobDrafts((p) => ({ ...p, [row.jobId]: updater(p[row.jobId] || {}) }));
                  }
                };
                return (
                  <View
                    key={row.jobId}
                    style={[
                      styles.posterRow,
                      idx % 2 === 1 && { backgroundColor: '#f8fafc' },
                      !included && { opacity: 0.45 },
                    ]}
                  >
                    <View style={styles.snoCircle}>
                      <Text style={styles.snoText}>{idx + 1}</Text>
                    </View>

                    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 }}>
                      <BankThumb logo={row.companyLogo} bankName={row.bankName} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowRoleText} numberOfLines={2}>
                          {row.displayLabel || `${row.bankName} (${row.jobTitle})`}
                        </Text>
                        <Text style={styles.rowMetaText}>
                          Closed: {closedCount} • Applied: {appliedCount}
                        </Text>
                      </View>
                    </View>

                    {isAdmin ? (
                      <View style={{ alignItems: 'center', gap: 3 }}>
                        <TextInput
                          style={styles.posterTargetInput}
                          keyboardType="numeric"
                          value={val}
                          onChangeText={(v) => setRowDraft((prev) => ({ ...prev, targetCount: v }))}
                        />
                        <TouchableOpacity
                          onPress={() => setRowDraft((prev) => ({ ...prev, showInPoster: !included }))}
                        >
                          <Text style={{ fontSize: 9, fontWeight: '800', color: included ? '#059669' : '#dc2626' }}>
                            {included ? '✓ Show' : '✕ Hidden'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={{ width: 54, alignItems: 'center' }}>
                        <Text style={styles.posterTargetNum}>{val}</Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>

            {/* Total Target Gold Bar */}
            <View style={styles.totalBar}>
              <Text style={styles.totalBarLabel}>🎯 Total Target : </Text>
              <Text style={styles.totalBarNum}>{totalPosterTarget}</Text>
              <Text style={styles.totalBarLabel}> Candidates</Text>
            </View>

            {/* 3 Bottom Pills */}
            <View style={styles.bottomPillsRow}>
              <View style={styles.goldPill}><Text style={styles.goldPillText}>🏆 Achieve Target</Text></View>
              <View style={styles.goldPill}><Text style={styles.goldPillText}>👥 Grow Together</Text></View>
              <View style={styles.goldPill}><Text style={styles.goldPillText}>🎁 Win Rewards</Text></View>
            </View>
          </View>
        </View>
      ) : innerTab === 'jobs' ? (
        <View>
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search bank or job title (24 openings)..."
            placeholderTextColor="#94a3b8"
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <TouchableOpacity
              style={[styles.pill, selectedBank === 'ALL' && styles.pillActive]}
              onPress={() => setSelectedBank('ALL')}
            >
              <Text style={[styles.pillText, selectedBank === 'ALL' && styles.pillTextActive]}>
                All ({data.totalJobsCount || 0})
              </Text>
            </TouchableOpacity>
            {(data.banks || []).map((b) => (
              <TouchableOpacity
                key={b.bankName}
                style={[styles.pill, selectedBank === b.bankName && styles.pillActive]}
                onPress={() => setSelectedBank(b.bankName)}
              >
                <Text style={[styles.pillText, selectedBank === b.bankName && styles.pillTextActive]}>
                  {b.bankName} ({b.totalJobs})
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {filteredBanks.map((bank) => {
            const bankIds = bank.jobs.map((j) => j.jobId);
            return (
              <View key={bank.bankName} style={styles.bankCard}>
                <View style={styles.bankHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.bankTitle}>🏦 {bank.bankName}</Text>
                    <Text style={styles.bankSub}>
                      {bank.jobs.length} Jobs • Target: {isAdmin ? bank.totalTarget : bank.myTotalTarget} • Closed: {isAdmin ? bank.totalClosed : bank.myClosed}
                    </Text>
                  </View>
                  {isAdmin && (
                    <TouchableOpacity
                      style={styles.saveSmallBtn}
                      disabled={saving}
                      onPress={() => handleSaveJob(bankIds, bank.bankName)}
                    >
                      <Text style={styles.saveSmallBtnText}>Save Bank</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <View style={{ padding: 10, gap: 10 }}>
                  {bank.jobs.map((job) => {
                    const draft = jobDrafts[job.jobId] || { targetCount: '0', rewardText: '', note: '' };
                    const targetVal = job.myTargetCount || job.targetCount || 0;
                    const closedVal = isAdmin ? job.teamClosedCount : job.myClosedCount;
                    const appliedVal = isAdmin ? job.teamAppliedCount : job.myAppliedCount;
                    const pct = targetVal > 0 ? Math.min(100, Math.round((closedVal / targetVal) * 100)) : 0;
                    const isHold = String(job.status || '').toLowerCase().includes('hold');

                    return (
                      <View key={job.jobId} style={styles.jobBox}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                          <Text style={styles.jobTitle}>{job.jobTitle}</Text>
                          <View style={[styles.statusBadge, { backgroundColor: isHold ? '#fef3c7' : '#dcfce7' }]}>
                            <Text style={{ fontSize: 10, fontWeight: '800', color: isHold ? '#92400e' : '#166534' }}>
                              {job.status || 'Active'}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.jobStatsRow}>
                          <Text style={styles.jobStat}>Target: <Text style={{ color: '#1d4ed8', fontWeight: '900' }}>{targetVal}</Text></Text>
                          <Text style={styles.jobStat}>Applied: <Text style={{ color: '#0f172a', fontWeight: '800' }}>{appliedVal}</Text></Text>
                          <Text style={styles.jobStat}>Closed: <Text style={{ color: '#059669', fontWeight: '900' }}>{closedVal}</Text></Text>
                        </View>

                        {targetVal > 0 && (
                          <View style={styles.progressBg}>
                            <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: pct >= 100 ? '#10b981' : '#2563eb' }]} />
                          </View>
                        )}

                        {isAdmin && (
                          <View style={styles.editRow}>
                            <TextInput
                              style={[styles.numInput, { flex: 0.45 }]}
                              keyboardType="numeric"
                              value={draft.targetCount}
                              onChangeText={(v) => setJobDrafts((p) => ({ ...p, [job.jobId]: { ...p[job.jobId], targetCount: v } }))}
                              placeholder="Target"
                            />
                            <TextInput
                              style={[styles.numInput, { flex: 1 }]}
                              value={draft.rewardText}
                              onChangeText={(v) => setJobDrafts((p) => ({ ...p, [job.jobId]: { ...p[job.jobId], rewardText: v } }))}
                              placeholder="Reward / Note"
                            />
                            <TouchableOpacity
                              style={styles.saveJobBtn}
                              disabled={saving}
                              onPress={() => handleSaveJob([job.jobId], job.jobTitle)}
                            >
                              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Save</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {!isAdmin && myTarget && (
            <View style={styles.heroCard}>
              <Text style={styles.heroBadge}>MY ADMIN TARGET • {formatMonthLabel(month).toUpperCase()}</Text>
              <Text style={styles.heroTitle}>{myTarget.name}: Closed {myTarget.closedThisMonth} / {myTarget.overallTarget} • Applied {myTarget.appliedThisMonth} / {myTarget.candidateTarget}</Text>
            </View>
          )}
          {(data.hrs || []).map((hr) => {
            const isMe = !isAdmin && (String(hr.hrId) === String(currentUser?.id) || String(hr.referralCode || '').toLowerCase() === String(currentUser?.referralCode || '').toLowerCase());
            const draft = hrDrafts[hr.hrId] || { overallTarget: '0', candidateTarget: '0', note: '' };
            return (
              <View key={hr.hrId} style={[styles.hrCard, isMe && { borderColor: '#2563eb', backgroundColor: '#eff6ff' }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={styles.hrName}>{hr.name} {isMe ? '(You)' : ''}</Text>
                    <Text style={styles.hrSub}>{hr.referralCode} • {hr.branch || '—'}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 12, fontWeight: '900', color: '#059669' }}>
                      Closed: {hr.closedThisMonth} / {hr.overallTarget}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: '#1d4ed8' }}>
                      Candidates: {hr.appliedThisMonth} / {hr.candidateTarget}
                    </Text>
                  </View>
                </View>
                {hr.note ? <Text style={{ fontSize: 11, color: '#9a3412', marginTop: 4 }}>📌 {hr.note}</Text> : null}

                {isAdmin && (
                  <View style={styles.editRow}>
                    <TextInput
                      style={[styles.numInput, { flex: 0.5 }]}
                      keyboardType="numeric"
                      value={draft.overallTarget}
                      onChangeText={(v) => setHrDrafts((p) => ({ ...p, [hr.hrId]: { ...p[hr.hrId], overallTarget: v } }))}
                      placeholder="Close Tgt"
                    />
                    <TextInput
                      style={[styles.numInput, { flex: 0.5 }]}
                      keyboardType="numeric"
                      value={draft.candidateTarget}
                      onChangeText={(v) => setHrDrafts((p) => ({ ...p, [hr.hrId]: { ...p[hr.hrId], candidateTarget: v } }))}
                      placeholder="Cand Tgt"
                    />
                    <TouchableOpacity
                      style={[styles.saveJobBtn, { backgroundColor: '#7c3aed' }]}
                      disabled={saving}
                      onPress={() => handleSaveHr([hr.hrId], hr.name)}
                    >
                      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Save</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f1f5f9', padding: 12 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  backBtn: { backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9, borderWidth: 1, borderColor: '#cbd5e1' },
  backBtnText: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  monthBar: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 6, paddingVertical: 4, gap: 6 },
  monthArrow: { paddingHorizontal: 8, paddingVertical: 2 },
  monthArrowText: { fontSize: 18, fontWeight: '900', color: '#2563eb' },
  monthLabel: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  switchRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  switchBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', backgroundColor: '#fff', alignItems: 'center' },
  switchBtnActiveRed: { borderColor: '#dc2626', backgroundColor: '#fef2f2', borderWidth: 2 },
  switchBtnActive: { borderColor: '#2563eb', backgroundColor: '#eff6ff', borderWidth: 2 },
  switchBtnActivePurple: { borderColor: '#7c3aed', backgroundColor: '#f5f3ff', borderWidth: 2 },
  switchText: { fontSize: 11.5, fontWeight: '800', color: '#475569' },
  switchTextActiveRed: { color: '#b91c1c' },
  switchTextActive: { color: '#1d4ed8' },
  switchTextActivePurple: { color: '#6d28d9' },
  metaEditorCard: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#cbd5e1', padding: 10, marginBottom: 10, gap: 8 },
  metaEditorTitle: { fontSize: 12.5, fontWeight: '900', color: '#0f172a' },
  metaGridRow: { flexDirection: 'row', gap: 8 },
  savePosterTopBtn: { backgroundColor: '#dc2626', paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  posterOuter: { backgroundColor: '#bae6fd', borderRadius: 18, borderWidth: 2.5, borderColor: '#0f296b', overflow: 'hidden', paddingBottom: 14 },
  posterTopBrand: { backgroundColor: '#fff', padding: 10, alignItems: 'center', borderBottomWidth: 1.5, borderBottomColor: '#cbd5e1' },
  posterBrandName: { fontSize: 13.5, fontWeight: '900', color: '#0f296b' },
  posterBrandSub: { fontSize: 9.5, fontWeight: '700', color: '#475569', marginTop: 2 },
  posterRibbon: { marginHorizontal: 12, marginTop: 12, backgroundColor: '#b91c1c', borderRadius: 12, borderWidth: 2, borderColor: '#fde047', padding: 10, alignItems: 'center' },
  posterRibbonTitle: { fontSize: 16, fontWeight: '900', color: '#fff', letterSpacing: 0.6 },
  posterRibbonSubPill: { marginTop: 4, backgroundColor: '#facc15', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 2 },
  posterRibbonSubText: { fontSize: 11, fontWeight: '900', color: '#7f1d1d' },
  calloutRow: { flexDirection: 'row', gap: 8, marginHorizontal: 12, marginTop: 10 },
  deadlineBox: { flex: 1, backgroundColor: '#fff', borderRadius: 12, borderWidth: 2, borderColor: '#0f296b', overflow: 'hidden', alignItems: 'center' },
  deadlineHead: { width: '100%', backgroundColor: '#dc2626', color: '#fff', textAlign: 'center', fontSize: 10, fontWeight: '900', paddingVertical: 3 },
  deadlineVal: { fontSize: 17, fontWeight: '900', color: '#0f296b', paddingVertical: 6 },
  rewardBox: { flex: 1.25, backgroundColor: '#92400e', borderRadius: 12, borderWidth: 2, borderColor: '#fde047', padding: 8, alignItems: 'center', justifyContent: 'center' },
  rewardTitle: { fontSize: 15, fontWeight: '900', color: '#fef08a' },
  rewardSub: { fontSize: 10.5, fontWeight: '700', color: '#fde68a', marginTop: 2 },
  posterTableWrap: { marginHorizontal: 10, marginTop: 10, backgroundColor: '#fff', borderRadius: 12, borderWidth: 2.5, borderColor: '#0f296b', overflow: 'hidden' },
  posterTableHead: { backgroundColor: '#0f296b', flexDirection: 'row', paddingVertical: 9, paddingHorizontal: 8, alignItems: 'center' },
  thText: { color: '#fff', fontSize: 12, fontWeight: '900' },
  posterRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: '#fff' },
  snoCircle: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#0f172a', alignItems: 'center', justifyContent: 'center', marginRight: 6 },
  snoText: { color: '#fff', fontSize: 10.5, fontWeight: '900' },
  rowRoleText: { fontSize: 12, fontWeight: '800', color: '#0f172a' },
  rowMetaText: { fontSize: 10, color: '#64748b', marginTop: 1 },
  posterTargetNum: { fontSize: 17, fontWeight: '900', color: '#dc2626' },
  posterTargetInput: { width: 56, paddingVertical: 3, paddingHorizontal: 6, borderRadius: 7, borderWidth: 1.5, borderColor: '#dc2626', textAlign: 'center', fontSize: 14, fontWeight: '900', color: '#dc2626', backgroundColor: '#fff' },
  totalBar: { marginHorizontal: 12, marginTop: 12, backgroundColor: '#facc15', borderRadius: 24, borderWidth: 2.5, borderColor: '#fff', paddingVertical: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  totalBarLabel: { fontSize: 14, fontWeight: '900', color: '#0f296b' },
  totalBarNum: { fontSize: 20, fontWeight: '900', color: '#dc2626' },
  bottomPillsRow: { flexDirection: 'row', gap: 6, marginHorizontal: 10, marginTop: 10 },
  goldPill: { flex: 1, backgroundColor: '#fef08a', borderRadius: 10, borderWidth: 1.5, borderColor: '#fff', paddingVertical: 7, alignItems: 'center' },
  goldPillText: { fontSize: 10, fontWeight: '900', color: '#0f296b' },
  heroCard: { backgroundColor: '#0f172a', borderRadius: 14, padding: 12, marginBottom: 4 },
  heroBadge: { fontSize: 10, fontWeight: '800', color: '#fde047' },
  heroTitle: { fontSize: 13.5, fontWeight: '800', color: '#fff', marginTop: 3 },
  searchInput: { backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, marginBottom: 8, color: '#0f172a' },
  pill: { backgroundColor: '#fff', borderRadius: 20, borderWidth: 1, borderColor: '#cbd5e1', paddingHorizontal: 12, paddingVertical: 6, marginRight: 7 },
  pillActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  pillText: { fontSize: 11.5, fontWeight: '700', color: '#334155' },
  pillTextActive: { color: '#fff' },
  bankCard: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#cbd5e1', marginBottom: 12, overflow: 'hidden' },
  bankHeader: { backgroundColor: '#f8fafc', padding: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bankTitle: { fontSize: 14.5, fontWeight: '900', color: '#0f172a' },
  bankSub: { fontSize: 11, color: '#475569', marginTop: 2, fontWeight: '600' },
  saveSmallBtn: { backgroundColor: '#0f172a', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  saveSmallBtnText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  jobBox: { backgroundColor: '#f8fafc', borderRadius: 10, borderWidth: 1, borderColor: '#e2e8f0', padding: 10, gap: 6 },
  jobTitle: { flex: 1, fontSize: 13, fontWeight: '800', color: '#0f172a' },
  statusBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  jobStatsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  jobStat: { fontSize: 11.5, color: '#475569' },
  progressBg: { height: 6, backgroundColor: '#e2e8f0', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%' },
  editRow: { flexDirection: 'row', gap: 6, marginTop: 4, alignItems: 'center' },
  numInput: { backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#93c5fd', paddingHorizontal: 8, paddingVertical: 5, fontSize: 12, color: '#0f172a' },
  saveJobBtn: { backgroundColor: '#2563eb', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  hrCard: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#cbd5e1', padding: 12 },
  hrName: { fontSize: 14, fontWeight: '900', color: '#0f172a' },
  hrSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
});
