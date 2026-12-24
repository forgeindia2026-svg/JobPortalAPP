import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
  ScrollView,
} from 'react-native';
import { theme } from '../../styles/theme';
import StatusBadge from '../../components/common/StatusBadge';
import JobFormModal from '../../components/modals/JobFormModal';
import jobService from '../../services/jobService';
import categoryService from '../../services/categoryService';
import companyService from '../../services/companyService';
import {
  computeOfferFromLabel,
  extractOfferPercent,
  parseFeeAmount,
} from '../../utils/ficOfferHelper';

export default function AdminJobsScreen() {
  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [jobTagFilter, setJobTagFilter] = useState('all'); // 'all' | 'Manipal' | 'Cracket' | 'unset'

  // Modal
  const [jobModalVisible, setJobModalVisible] = useState(false);
  const [jobToEdit, setJobToEdit] = useState(null);
  const [statusModalJob, setStatusModalJob] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  // FIC Training Fee Offer Modal (Bulk/Selective)
  const [offerModalVisible, setOfferModalVisible] = useState(false);
  const [offerSelectedIds, setOfferSelectedIds] = useState([]);
  const [offerFeeInput, setOfferFeeInput] = useState('');
  const [offerLabelInput, setOfferLabelInput] = useState('Special Offer');
  const [offerEndDateInput, setOfferEndDateInput] = useState('');
  const [savingOffer, setSavingOffer] = useState(false);

  const getIstDatePlusDays = (days = 0) => {
    const d = new Date(Date.now() + 330 * 60 * 1000 + days * 86400000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  };

  const getRemainingLabel = (endStr = '') => {
    const clean = String(endStr || '').trim();
    if (!clean) return '';
    const diff = Math.round((Date.parse(`${clean}T00:00:00+05:30`) - Date.parse(`${getIstDatePlusDays(0)}T00:00:00+05:30`)) / 86400000);
    if (isNaN(diff)) return '';
    if (diff < 0) return 'Expired';
    if (diff === 0) return 'Ends Today';
    if (diff === 1) return '1 Day Left';
    return `${diff} Days Left`;
  };

  const handleUpdateJobStatus = async (job, newStatus) => {
    if (!job) return;
    try {
      setUpdatingStatusId(job.id);
      // Optimistic update on mobile UI
      setJobs(prev => prev.map(j => j.id === job.id ? { ...j, status: newStatus } : j));
      setStatusModalJob(null);

      await jobService.updateJob(job.id, { ...job, status: newStatus });
      loadData();
    } catch (err) {
      console.error('Error updating job status:', err);
      Alert.alert('Error', err.message || 'Failed to update job status');
      loadData();
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const loadData = useCallback(async () => {
    try {
      const [jobsData, catsData, compsData] = await Promise.all([
        jobService.getJobs().catch(() => []),
        categoryService.getCategories().catch(() => []),
        companyService.getCompanies().catch(() => []),
      ]);

      setJobs(jobsData);
      setCategories(catsData);
      setCompanies(compsData);
    } catch (err) {
      console.error('Error loading jobs data:', err);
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

  const handleUpdateJobTag = async (job, nextTag) => {
    if (!job) return;
    try {
      setUpdatingStatusId(job.id);
      setJobs(prev => prev.map(j => j.id === job.id ? { ...j, adminProcessTag: nextTag } : j));
      await jobService.updateJob(job.id, { ...job, adminProcessTag: nextTag });
    } catch (err) {
      console.error('Error updating job tag:', err);
      Alert.alert('Error', err.message || 'Failed to update job tag');
      loadData();
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      const tagLower = String(j.adminProcessTag || '').trim().toLowerCase();
      if (jobTagFilter === 'Manipal' && tagLower !== 'manipal') return false;
      if (jobTagFilter === 'Cracket' && tagLower !== 'cracket' && tagLower !== 'crackit') return false;
      if (jobTagFilter === 'unset' && Boolean(tagLower)) return false;
      const q = searchTerm.toLowerCase();
      return (
        !searchTerm ||
        (j.title && j.title.toLowerCase().includes(q)) ||
        (j.companyName && j.companyName.toLowerCase().includes(q)) ||
        (j.location && j.location.toLowerCase().includes(q)) ||
        (j.programName && j.programName.toLowerCase().includes(q))
      );
    });
  }, [jobs, searchTerm, jobTagFilter]);

  const handleDeleteJob = (job) => {
    Alert.alert(
      'Delete Job Opening',
      `Are you sure you want to delete "${job.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await jobService.deleteJob(job.id);
              loadData();
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to delete job');
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item: job }) => {
    const currentStatus = job.status || 'Active';
    const statusLower = currentStatus.toLowerCase();

    let badgeBg = '#ecfdf5';
    let badgeBorder = '#10b981';
    let badgeColor = '#047857';
    let badgeIcon = '✓';

    if (statusLower === 'hold on' || statusLower === 'hold') {
      badgeBg = '#fef3c7';
      badgeBorder = '#f59e0b';
      badgeColor = '#92400e';
      badgeIcon = '⏸️';
    } else if (statusLower === 'draft') {
      badgeBg = '#f1f5f9';
      badgeBorder = '#94a3b8';
      badgeColor = '#475569';
      badgeIcon = '📝';
    } else if (statusLower === 'closed') {
      badgeBg = '#fef2f2';
      badgeBorder = '#ef4444';
      badgeColor = '#b91c1c';
      badgeIcon = '🔒';
    }

    const isUpdating = updatingStatusId === job.id;

    return (
      <View style={styles.card}>
        <View style={styles.cardTop}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.jobTitle}>{job.title}</Text>
            <Text style={styles.companyName}>
              {job.companyName || 'Corporate Partner'} • {job.categoryName || 'Job Opening'}
            </Text>
            {job.programName ? (
              <Text style={styles.programName}>⭐ {job.programName}</Text>
            ) : null}
          </View>
          <TouchableOpacity
            style={[
              styles.statusSelectorBtn,
              { backgroundColor: badgeBg, borderColor: badgeBorder }
            ]}
            onPress={() => setStatusModalJob(job)}
            activeOpacity={0.7}
            disabled={isUpdating}
          >
            {isUpdating ? (
              <ActivityIndicator size="small" color={badgeColor} style={{ marginRight: 4 }} />
            ) : null}
            <Text style={[styles.statusSelectorText, { color: badgeColor }]}>
              {badgeIcon} {currentStatus} ▾
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoGrid}>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Salary / CTC</Text>
            <Text style={styles.infoVal}>{job.salary}</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Location</Text>
            <Text style={styles.infoVal}>{job.location}</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Job Type</Text>
            <Text style={styles.infoVal}>{job.jobType || 'Full Time'}</Text>
          </View>
          <View style={styles.infoCol}>
            <Text style={styles.infoLabel}>Openings</Text>
            <Text style={styles.infoVal}>{job.openings ?? 'N/A'}</Text>
          </View>
        </View>

        {job.trainingPeriod ? (
          <View style={styles.trainingBox}>
            <Text style={styles.trainingTitle}>Induction / Training:</Text>
            <Text style={styles.trainingText}>{job.trainingPeriod}</Text>
          </View>
        ) : null}

        {/* Admin-only Internal Tag (Hidden Outside Admin) */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
          <Text style={{ fontSize: 11, fontWeight: '800', color: '#475569' }}>🔒 Admin Tag:</Text>
          {[
            { val: 'Manipal', label: '🏛️ Manipal', bg: '#eff6ff', activeBg: '#1d4ed8', border: '#bfdbfe', color: '#1d4ed8' },
            { val: 'Cracket', label: '⚡ Cracket', bg: '#f5f3ff', activeBg: '#7c3aed', border: '#ddd6fe', color: '#6d28d9' },
            { val: '', label: 'None', bg: '#f8fafc', activeBg: '#475569', border: '#cbd5e1', color: '#64748b' },
          ].map((opt) => {
            const active = String(job.adminProcessTag || '').toLowerCase() === opt.val.toLowerCase();
            return (
              <TouchableOpacity
                key={opt.val || 'none'}
                onPress={() => handleUpdateJobTag(job, opt.val)}
                activeOpacity={0.75}
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                  borderRadius: 12,
                  backgroundColor: active ? opt.activeBg : opt.bg,
                  borderWidth: 1,
                  borderColor: active ? opt.activeBg : opt.border,
                }}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#ffffff' : opt.color }}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.editBtn}
            onPress={() => {
              setJobToEdit(job);
              setJobModalVisible(true);
            }}
          >
            <Text style={styles.editBtnText}>✏️ Edit Job</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={() => handleDeleteJob(job)}
          >
            <Text style={styles.deleteBtnText}>🗑️ Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search job titles, locations..."
            placeholderTextColor="#94a3b8"
            value={searchTerm}
            onChangeText={setSearchTerm}
            autoCapitalize="none"
            returnKeyType="search"
            blurOnSubmit={false}
          />
        </View>
        <TouchableOpacity
          style={[styles.createBtn, { backgroundColor: '#ea580c' }]}
          onPress={() => {
            setOfferSelectedIds([]);
            setOfferFeeInput('');
            setOfferLabelInput('Special Offer');
            setOfferEndDateInput(getIstDatePlusDays(7));
            setOfferModalVisible(true);
          }}
        >
          <Text style={styles.createBtnText}>🎁 Offers</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.createBtn}
          onPress={() => {
            setJobToEdit(null);
            setJobModalVisible(true);
          }}
        >
          <Text style={styles.createBtnText}>+ New Job</Text>
        </TouchableOpacity>
      </View>

      {/* Admin-Only Manipal / Cracket Filter Bar */}
      <View style={{ backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', paddingHorizontal: 12, paddingVertical: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
          {[
            { id: 'all', label: `All (${jobs.length})`, activeBg: '#0f172a' },
            { id: 'Manipal', label: `🏛️ Manipal (${jobs.filter(j => String(j.adminProcessTag || '').toLowerCase() === 'manipal').length})`, activeBg: '#1d4ed8' },
            { id: 'Cracket', label: `⚡ Cracket (${jobs.filter(j => ['cracket', 'crackit'].includes(String(j.adminProcessTag || '').toLowerCase())).length})`, activeBg: '#7c3aed' },
            { id: 'unset', label: `Not Set (${jobs.filter(j => !j.adminProcessTag).length})`, activeBg: '#475569' },
          ].map((opt) => {
            const active = jobTagFilter === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                onPress={() => setJobTagFilter(opt.id)}
                activeOpacity={0.75}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                  borderRadius: 16,
                  backgroundColor: active ? opt.activeBg : '#f1f5f9',
                  borderWidth: 1,
                  borderColor: active ? opt.activeBg : '#cbd5e1',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#ffffff' : '#334155' }}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0f172a" />
          <Text style={styles.loadingText}>Loading job openings...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredJobs}
          keyExtractor={(item, index) => String(item.id || item._id || index)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>💼</Text>
              <Text style={styles.emptyTitle}>No job openings found</Text>
              <Text style={styles.emptySub}>Tap "+ New Job" to create a new opening.</Text>
            </View>
          }
        />
      )}

      {/* Job Form Modal */}
      <JobFormModal
        visible={jobModalVisible}
        onClose={() => setJobModalVisible(false)}
        jobToEdit={jobToEdit}
        categories={categories}
        companies={companies}
        onSaveSuccess={() => {
          loadData();
        }}
      />

      {/* Job Status Selection Modal */}
      <Modal
        visible={!!statusModalJob}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setStatusModalJob(null)}
      >
        <TouchableOpacity
          style={styles.statusModalBackdrop}
          activeOpacity={1}
          onPress={() => setStatusModalJob(null)}
        >
          <View style={styles.statusModalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.statusModalHeader}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.statusModalTitle} numberOfLines={1}>
                  Update Job Status
                </Text>
                <Text style={styles.statusModalSub} numberOfLines={1}>
                  {statusModalJob?.title} • {statusModalJob?.companyName}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setStatusModalJob(null)} style={{ padding: 4 }}>
                <Text style={{ fontSize: 18, color: '#64748b', fontWeight: '800' }}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.statusOptionsList}>
              {[
                {
                  id: 'Active',
                  icon: '✓',
                  title: 'Active',
                  desc: 'Visible & open for applications on customer website and mobile app.',
                  bg: '#ecfdf5',
                  border: '#10b981',
                  color: '#047857',
                },
                {
                  id: 'Hold On',
                  icon: '⏸️',
                  title: 'Hold On',
                  desc: 'Applications temporarily paused. Shows "Hold On" badge on website & app.',
                  bg: '#fef3c7',
                  border: '#f59e0b',
                  color: '#92400e',
                },
                {
                  id: 'Draft',
                  icon: '📝',
                  title: 'Draft',
                  desc: 'Saved as draft. Completely hidden from customer website and mobile app.',
                  bg: '#f1f5f9',
                  border: '#94a3b8',
                  color: '#475569',
                },
                {
                  id: 'Closed',
                  icon: '🔒',
                  title: 'Closed',
                  desc: 'Job drive closed. Hidden from candidate search & applications.',
                  bg: '#fef2f2',
                  border: '#ef4444',
                  color: '#b91c1c',
                },
              ].map((opt) => {
                const isSelected = (statusModalJob?.status || 'Active').toLowerCase() === opt.id.toLowerCase();
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.statusOptionItem,
                      {
                        borderColor: isSelected ? opt.border : '#e2e8f0',
                        backgroundColor: isSelected ? opt.bg : '#ffffff',
                      },
                    ]}
                    onPress={() => handleUpdateJobStatus(statusModalJob, opt.id)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.statusOptionIconBox, { backgroundColor: opt.bg, borderColor: opt.border }]}>
                      <Text style={{ fontSize: 16 }}>{opt.icon}</Text>
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text style={[styles.statusOptionTitle, { color: opt.color }]}>
                          {opt.title}
                        </Text>
                        {isSelected ? (
                          <View style={[styles.currentStatusPill, { backgroundColor: opt.border }]}>
                            <Text style={styles.currentStatusPillText}>Current</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.statusOptionDesc}>{opt.desc}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* FIC TRAINING FEE OFFERS MODAL (SELECT ROLES & APPLY OFFER) */}
      <Modal
        visible={offerModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setOfferModalVisible(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.58)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#ffffff', borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '88%', overflow: 'hidden' }}>
            <View style={{ backgroundColor: '#9a3412', padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800' }}>🎁 FIC Training Fee Offers</Text>
                <Text style={{ color: '#ffedd5', fontSize: 11.5, marginTop: 2 }}>
                  Select specific roles &amp; apply offer training cost
                </Text>
              </View>
              <TouchableOpacity onPress={() => setOfferModalVisible(false)}>
                <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800', paddingHorizontal: 6 }}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={{ padding: 12, backgroundColor: '#fff7ed', borderBottomWidth: 1, borderBottomColor: '#fed7aa' }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  style={{ flex: 1, borderWidth: 1, borderColor: '#fdba74', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#fff', fontSize: 13, color: '#0f172a' }}
                  placeholder={extractOfferPercent(offerLabelInput) ? `Auto (${extractOfferPercent(offerLabelInput)}% OFF)` : 'Offer Fee (e.g. 1,50,000)'}
                  placeholderTextColor="#94a3b8"
                  value={offerFeeInput}
                  onChangeText={setOfferFeeInput}
                />
                <TextInput
                  style={{ flex: 1, borderWidth: 1, borderColor: '#fdba74', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, backgroundColor: '#fff', fontSize: 13, color: '#0f172a' }}
                  placeholder="Tag or % (e.g. 20%)"
                  placeholderTextColor="#94a3b8"
                  value={offerLabelInput}
                  onChangeText={(nextLbl) => {
                    setOfferLabelInput(nextLbl);
                    const pct = extractOfferPercent(nextLbl);
                    if (pct) {
                      const pool = offerSelectedIds.length > 0
                        ? jobs.filter((j) => offerSelectedIds.includes(j.id))
                        : jobs.filter((j) => j.companyId !== 'comp_fic_hr');
                      const fees = Array.from(new Set(
                        pool
                          .map((j) => computeOfferFromLabel(j.interviewCrackFee || j.trainingFee || '', nextLbl))
                          .filter(Boolean)
                          .map((r) => r.formattedOfferFee)
                      ));
                      setOfferFeeInput(fees.length === 1 ? fees[0] : '');
                    }
                  }}
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 5, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                {['10% OFF', '15% OFF', '20% OFF', '25% OFF', '30% OFF', '50% OFF'].map((lbl) => (
                  <TouchableOpacity
                    key={lbl}
                    onPress={() => {
                      setOfferLabelInput(lbl);
                      const pool = offerSelectedIds.length > 0
                        ? jobs.filter((j) => offerSelectedIds.includes(j.id))
                        : jobs.filter((j) => j.companyId !== 'comp_fic_hr');
                      const fees = Array.from(new Set(
                        pool
                          .map((j) => computeOfferFromLabel(j.interviewCrackFee || j.trainingFee || '', lbl))
                          .filter(Boolean)
                          .map((r) => r.formattedOfferFee)
                      ));
                      setOfferFeeInput(fees.length === 1 ? fees[0] : '');
                    }}
                    style={{
                      backgroundColor: offerLabelInput === lbl ? '#ea580c' : '#ffffff',
                      borderWidth: 1,
                      borderColor: '#fdba74',
                      paddingHorizontal: 7,
                      paddingVertical: 3,
                      borderRadius: 10,
                    }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: offerLabelInput === lbl ? '#ffffff' : '#9a3412' }}>
                      {lbl}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
                <TextInput
                  style={{ width: 120, borderWidth: 1, borderColor: '#fdba74', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, backgroundColor: '#fff', fontSize: 12.5, color: '#0f172a' }}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94a3b8"
                  value={offerEndDateInput}
                  onChangeText={setOfferEndDateInput}
                />
                {[3, 7, 15, 30].map((days) => {
                  const target = getIstDatePlusDays(days);
                  const active = offerEndDateInput === target;
                  return (
                    <TouchableOpacity
                      key={days}
                      onPress={() => setOfferEndDateInput(target)}
                      style={{
                        backgroundColor: active ? '#ea580c' : '#ffffff',
                        borderWidth: 1,
                        borderColor: '#fdba74',
                        paddingHorizontal: 8,
                        paddingVertical: 5,
                        borderRadius: 12,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#ffffff' : '#9a3412' }}>
                        +{days}d
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {offerEndDateInput ? (
                  <Text style={{ fontSize: 11, fontWeight: '800', color: '#b45309' }}>
                    ⏳ {getRemainingLabel(offerEndDateInput)}
                  </Text>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity
                  disabled={savingOffer || offerSelectedIds.length === 0}
                  onPress={async () => {
                    const activePctVal = extractOfferPercent(offerLabelInput);
                    if (!offerFeeInput.trim() && !activePctVal) {
                      Alert.alert('Required', 'Please enter Offer Training Fee (e.g. 1,50,000) or a discount % (e.g. 20% OFF).');
                      return;
                    }
                    setSavingOffer(true);
                    try {
                      await jobService.updateFicTrainingOffersBulk({
                        jobIds: offerSelectedIds,
                        offerEnabled: true,
                        offerFee: offerFeeInput.trim(),
                        offerLabel: offerLabelInput.trim() || 'Special Offer',
                        offerEndDate: offerEndDateInput.trim(),
                        discountPercent: !offerFeeInput.trim() && activePctVal ? activePctVal : null,
                      });
                      setOfferSelectedIds([]);
                      await loadData();
                      Alert.alert('Success', 'Offer applied to selected roles!');
                    } catch (err) {
                      Alert.alert('Error', err?.message || 'Failed to apply offer');
                    } finally {
                      setSavingOffer(false);
                    }
                  }}
                  style={{
                    flex: 1,
                    backgroundColor: offerSelectedIds.length === 0 ? '#cbd5e1' : '#ea580c',
                    paddingVertical: 9,
                    borderRadius: 8,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12.5 }}>
                    {savingOffer ? 'Saving...' : `Apply Offer (${offerSelectedIds.length})`}
                  </Text>
                </TouchableOpacity>
                {offerSelectedIds.length > 0 && (
                  <TouchableOpacity
                    disabled={savingOffer}
                    onPress={async () => {
                      setSavingOffer(true);
                      try {
                        await jobService.updateFicTrainingOffersBulk({
                          jobIds: offerSelectedIds,
                          offerEnabled: false,
                        });
                        setOfferSelectedIds([]);
                        await loadData();
                        Alert.alert('Removed', 'Offer removed from selected roles.');
                      } catch (err) {
                        Alert.alert('Error', err?.message || 'Failed to remove offer');
                      } finally {
                        setSavingOffer(false);
                      }
                    }}
                    style={{ backgroundColor: '#fee2e2', borderWidth: 1, borderColor: '#fca5a5', paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' }}
                  >
                    <Text style={{ color: '#b91c1c', fontWeight: '800', fontSize: 12 }}>Clear</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            <ScrollView style={{ padding: 12 }}>
              {jobs.filter((j) => j.companyId !== 'comp_fic_hr').map((j) => {
                const isSel = offerSelectedIds.includes(j.id);
                const hasOffer = Boolean(j.ficTrainingOfferEnabled && j.ficTrainingOfferFee);
                return (
                  <TouchableOpacity
                    key={j.id}
                    onPress={() => setOfferSelectedIds((prev) => prev.includes(j.id) ? prev.filter((x) => x !== j.id) : [...prev, j.id])}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      padding: 10,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: isSel ? '#ea580c' : '#e2e8f0',
                      backgroundColor: isSel ? '#fff7ed' : '#ffffff',
                      marginBottom: 8,
                    }}
                  >
                    <Text style={{ fontSize: 16, marginRight: 10 }}>{isSel ? '☑️' : '⬜'}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#0f172a' }}>{j.title}</Text>
                      <Text style={{ fontSize: 11.5, color: '#64748b', marginTop: 1 }}>
                        {j.companyName || 'Company'} • Base Fee: {j.interviewCrackFee || j.trainingFee || '2,20,000'}
                        {isSel && !offerFeeInput.trim() && extractOfferPercent(offerLabelInput) && computeOfferFromLabel(j.interviewCrackFee || j.trainingFee || '', offerLabelInput)
                          ? ` → 🎁 ${computeOfferFromLabel(j.interviewCrackFee || j.trainingFee || '', offerLabelInput).formattedOfferFee}`
                          : ''}
                      </Text>
                      {hasOffer && (
                        <Text style={{ fontSize: 11.5, fontWeight: '800', color: getRemainingLabel(j.ficTrainingOfferEndDate) === 'Expired' ? '#dc2626' : '#15803d', marginTop: 2 }}>
                          🎁 Offer: {j.ficTrainingOfferFee} ({j.ficTrainingOfferLabel || 'Special Offer'})
                          {j.ficTrainingOfferEndDate ? ` • ⏳ ${getRemainingLabel(j.ficTrainingOfferEndDate)}` : ''}
                        </Text>
                      )}
                    </View>
                    {hasOffer && (
                      <TouchableOpacity
                        onPress={async () => {
                          setSavingOffer(true);
                          try {
                            await jobService.updateFicTrainingOffersBulk({ jobIds: [j.id], offerEnabled: false });
                            await loadData();
                          } finally {
                            setSavingOffer(false);
                          }
                        }}
                        style={{ backgroundColor: '#fef2f2', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: '#fecaca' }}
                      >
                        <Text style={{ color: '#dc2626', fontSize: 11, fontWeight: '800' }}>Remove</Text>
                      </TouchableOpacity>
                    )}
                  </TouchableOpacity>
                );
              })}
              <View style={{ height: 24 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topBar: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 38,
  },
  searchIcon: {
    fontSize: 13,
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0f172a',
    paddingVertical: 0,
  },
  createBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  listContent: {
    padding: 12,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...theme.shadows.sm,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  jobTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  companyName: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  programName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#d97706',
    marginTop: 2,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  infoCol: {
    width: '50%',
    paddingVertical: 3,
  },
  infoLabel: {
    fontSize: 11,
    color: '#64748b',
  },
  infoVal: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0f172a',
  },
  trainingBox: {
    backgroundColor: '#eff6ff',
    borderRadius: 8,
    padding: 8,
    marginTop: 10,
  },
  trainingTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2563eb',
    textTransform: 'uppercase',
  },
  trainingText: {
    fontSize: 11,
    color: '#1e40af',
    marginTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  editBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  deleteBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
  },
  deleteBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#dc2626',
  },
  statusSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1.5,
    alignSelf: 'flex-start',
  },
  statusSelectorText: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  statusModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  statusModalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
    elevation: 8,
  },
  statusModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#f8fafc',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  statusModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  statusModalSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  statusOptionsList: {
    padding: 12,
    gap: 10,
  },
  statusOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  statusOptionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusOptionTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  statusOptionDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
    lineHeight: 15,
  },
  currentStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  currentStatusPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ffffff',
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
  },
});
