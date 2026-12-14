import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  Image,
  Linking,
} from 'react-native';
import clientService from '../../services/clientService';
import applicationService from '../../services/applicationService';
import jobService from '../../services/jobService';
import interviewService from '../../services/interviewService';

const ALL_BANKS = [
  'Aditya Birla Capital',
  'Bandhan Bank',
  'Kotak Mahindra Bank',
  'IDFC First Bank',
  'Axis Bank',
  'Mahindra Finance',
  'HDFC Life',
  'TATA AIG',
  'YES Bank',
  'Suryoday Small Finance Bank',
  'Hero Housing Finance',
];

const BANK_LOGOS = {
  kotak: require('../../assets/images/logos/kotak_bank.png'),
  hdfc: require('../../assets/images/logos/Hdfc.jpg'),
  axis: require('../../assets/images/logos/axis_bank.png'),
  bandhan: require('../../assets/images/logos/bandhan_bank.png'),
  idfc: require('../../assets/images/logos/idfc_first_bank.png'),
  aditya: require('../../assets/images/logos/aditya_birla.jpg'),
  mahindra: require('../../assets/images/logos/mahindra_finance.png'),
  tata: require('../../assets/images/logos/tata_aig.png'),
  yes: require('../../assets/images/logos/Yes_Bank_Logo.jpg'),
  suryoday: require('../../assets/images/logos/suryoday.webp'),
  hero: require('../../assets/images/logos/hero_housing_finance.webp'),
};

const getBankLogo = (bankName) => {
  const n = String(bankName || '').toLowerCase().trim();
  if (n.includes('kotak')) return BANK_LOGOS.kotak;
  if (n.includes('hdfc')) return BANK_LOGOS.hdfc;
  if (n.includes('axis')) return BANK_LOGOS.axis;
  if (n.includes('bandhan')) return BANK_LOGOS.bandhan;
  if (n.includes('idfc')) return BANK_LOGOS.idfc;
  if (n.includes('aditya') || n.includes('birla')) return BANK_LOGOS.aditya;
  if (n.includes('mahindra')) return BANK_LOGOS.mahindra;
  if (n.includes('tata')) return BANK_LOGOS.tata;
  if (n.includes('yes')) return BANK_LOGOS.yes;
  if (n.includes('suryoday')) return BANK_LOGOS.suryoday;
  if (n.includes('hero')) return BANK_LOGOS.hero;
  return require('../../assets/images/logo.png');
};

const getNormalizedBankName = (rawName) => {
  const n = String(rawName || '').toLowerCase().trim();
  if (n.includes('kotak')) return 'Kotak Mahindra Bank';
  if (n.includes('mahindra finance') || (n.includes('mahindra') && !n.includes('kotak'))) return 'Mahindra Finance';
  if (n.includes('hdfc life')) return 'HDFC Life';
  if (n.includes('hdfc')) return 'HDFC Bank';
  if (n.includes('idfc')) return 'IDFC First Bank';
  if (n.includes('bandhan')) return 'Bandhan Bank';
  if (n.includes('axis')) return 'Axis Bank';
  if (n.includes('icici')) return 'ICICI Bank';
  if (n.includes('tata aig') || n.includes('tata')) return 'TATA AIG';
  if (n.includes('aditya birla') || n.includes('aditya')) return 'Aditya Birla Capital';
  if (n.includes('yes bank') || n.includes('yes')) return 'YES Bank';
  if (n.includes('suryoday')) return 'Suryoday Small Finance Bank';
  if (n.includes('hero')) return 'Hero Housing Finance';
  return rawName || 'Corporate Partner';
};

const BANK_BRAND_THEMES = {
  'aditya birla capital': {
    bg: '#b91c1c',
    border: '#dc2626',
    overlay: 'rgba(127, 29, 29, 0.4)',
  },
  'bandhan bank': {
    bg: '#0284c7',
    border: '#0369a1',
    overlay: 'rgba(15, 118, 110, 0.4)',
  },
  'kotak mahindra bank': {
    bg: '#002d62',
    border: '#0f2b48',
    overlay: 'rgba(30, 58, 138, 0.4)',
  },
  'idfc first bank': {
    bg: '#881337',
    border: '#9f1239',
    overlay: 'rgba(76, 5, 25, 0.4)',
  },
  'axis bank': {
    bg: '#701a75',
    border: '#831843',
    overlay: 'rgba(88, 28, 135, 0.4)',
  },
  'mahindra finance': {
    bg: '#be123c',
    border: '#e11d48',
    overlay: 'rgba(159, 18, 57, 0.4)',
  },
  'hdfc life': {
    bg: '#1d4ed8',
    border: '#2563eb',
    overlay: 'rgba(30, 64, 175, 0.4)',
  },
  'hdfc bank': {
    bg: '#1d4ed8',
    border: '#2563eb',
    overlay: 'rgba(30, 64, 175, 0.4)',
  },
  'tata aig': {
    bg: '#1e3a8a',
    border: '#1e40af',
    overlay: 'rgba(23, 37, 84, 0.4)',
  },
  'yes bank': {
    bg: '#0369a1',
    border: '#0284c7',
    overlay: 'rgba(7, 89, 133, 0.4)',
  },
  'suryoday small finance bank': {
    bg: '#c2410c',
    border: '#ea580c',
    overlay: 'rgba(154, 52, 18, 0.4)',
  },
};

const getBankTheme = (bankName) => {
  const lower = String(bankName || '').toLowerCase().trim();
  for (const [key, val] of Object.entries(BANK_BRAND_THEMES)) {
    if (lower.includes(key) || key.includes(lower)) return val;
  }
  return { bg: '#1e293b', border: '#334155', overlay: 'rgba(15, 23, 42, 0.4)' };
};

const CLOSED_STATUSES = ['selected', 'joined', 'joined manipal', 'converted', 'hired'];

export default function AdminClientDashboardScreen() {
  const [subTab, setSubTab] = useState('pipeline'); // 'pipeline' | 'accounts'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Data
  const [clients, setClients] = useState([]);
  const [applications, setApplications] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [interviews, setInterviews] = useState([]);

  // Preview selection
  const [previewClientId, setPreviewClientId] = useState('all');
  const [clientPickerVisible, setClientPickerVisible] = useState(false);

  // Active Bank Detail in Pipeline View (Drilldown)
  const [activeBankDetail, setActiveBankDetail] = useState(null);
  const [kpiFilterStatus, setKpiFilterStatus] = useState(null);
  const [detailSearch, setDetailSearch] = useState('');
  const [detailDateFilter, setDetailDateFilter] = useState('all');
  const [detailStatusFilter, setDetailStatusFilter] = useState('all');

  // Modals for Client Accounts
  const [addEditModalVisible, setAddEditModalVisible] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [clientForm, setClientForm] = useState({ name: '', email: '', mobile: '', password: '' });
  const [savingClient, setSavingClient] = useState(false);

  // Bank Access Modal
  const [accessModalVisible, setAccessModalVisible] = useState(false);
  const [accessClient, setAccessClient] = useState(null);
  const [selectedBanks, setSelectedBanks] = useState([]);
  const [savingAccess, setSavingAccess] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [clientsData, appsData, jobsData, intsData] = await Promise.all([
        clientService.getClients(),
        applicationService.getAllApplications().catch(() => []),
        jobService.getJobs().catch(() => ({ jobs: [] })),
        interviewService.getInterviews().catch(() => ({ interviews: [] })),
      ]);

      setClients(clientsData || []);
      setApplications(appsData || []);
      setJobs(jobsData.jobs || (Array.isArray(jobsData) ? jobsData : []));
      setInterviews(intsData.interviews || (Array.isArray(intsData) ? intsData : []));
    } catch (err) {
      console.error('Error loading client dashboard data:', err);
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

  const selectedPreviewClient = useMemo(() => {
    if (previewClientId === 'all') return null;
    return clients.find((c) => String(c.id || c._id) === String(previewClientId));
  }, [clients, previewClientId]);

  const allowedBanksForPreview = useMemo(() => {
    if (!selectedPreviewClient) return ALL_BANKS;
    return Array.isArray(selectedPreviewClient.allowedBanks) && selectedPreviewClient.allowedBanks.length > 0
      ? selectedPreviewClient.allowedBanks
      : ALL_BANKS;
  }, [selectedPreviewClient]);

  // Client filtered applications
  const clientFilteredApplications = useMemo(() => {
    const valid = applications.filter(
      (app) => app.status !== 'Payment Pending' && app.status !== 'unpaid'
    );

    return valid.filter((app) => {
      const norm = getNormalizedBankName(app.companyName);
      return allowedBanksForPreview.some((b) => norm.toLowerCase() === b.toLowerCase());
    });
  }, [applications, allowedBanksForPreview]);

  // Bank Groups matching user's exact screenshot
  const bankGroups = useMemo(() => {
    const map = {};

    allowedBanksForPreview.forEach((bName) => {
      const norm = getNormalizedBankName(bName);
      map[norm] = {
        bankName: norm,
        logo: getBankLogo(norm),
        totalCount: 0,
        processing: 0,
        interview: 0,
        documents: 0,
        selected: 0,
        rejected: 0,
        applications: [],
      };
    });

    clientFilteredApplications.forEach((app) => {
      const norm = getNormalizedBankName(app.companyName);
      if (!map[norm]) {
        map[norm] = {
          bankName: norm,
          logo: getBankLogo(norm),
          totalCount: 0,
          processing: 0,
          interview: 0,
          documents: 0,
          selected: 0,
          rejected: 0,
          applications: [],
        };
      }

      map[norm].totalCount++;
      map[norm].applications.push(app);

      const s = String(app.status || '').toLowerCase().trim();
      if (['rejected', 'not interested', 'cancelled'].includes(s)) {
        map[norm].rejected++;
      } else if ((CLOSED_STATUSES.includes(s) || s === 'selected' || s === 'final selected') && !s.includes('l1') && !s.includes('l2')) {
        map[norm].selected++;
      } else if (s.includes('l1') || s.includes('l2') || s.includes('interview')) {
        map[norm].interview++;
      } else if (s.includes('doc') || s.includes('verify') || s.includes('kyc')) {
        map[norm].documents++;
      } else {
        map[norm].processing++;
      }
    });

    return Object.values(map).sort((a, b) => b.totalCount - a.totalCount || a.bankName.localeCompare(b.bankName));
  }, [allowedBanksForPreview, clientFilteredApplications]);

  // 6 KPIs matching exact screenshot
  const kpis = useMemo(() => {
    let processing = 0;
    let interview = 0;
    let documents = 0;
    let selected = 0;
    let rejected = 0;

    clientFilteredApplications.forEach((app) => {
      const s = String(app.status || '').toLowerCase().trim();
      if (['rejected', 'not interested', 'cancelled'].includes(s)) {
        rejected++;
      } else if ((CLOSED_STATUSES.includes(s) || s === 'selected' || s === 'final selected') && !s.includes('l1') && !s.includes('l2')) {
        selected++;
      } else if (s.includes('l1') || s.includes('l2') || s.includes('interview')) {
        interview++;
      } else if (s.includes('doc') || s.includes('verify') || s.includes('kyc')) {
        documents++;
      } else {
        processing++;
      }
    });

    return {
      total: clientFilteredApplications.length,
      processing,
      interview,
      documents,
      selected,
      rejected,
    };
  }, [clientFilteredApplications]);

  // Detail Candidates for Bank Page
  const detailCandidates = useMemo(() => {
    if (!activeBankDetail && !kpiFilterStatus) return [];

    let list = clientFilteredApplications;

    if (activeBankDetail) {
      list = list.filter(
        (app) => getNormalizedBankName(app.companyName).toLowerCase() === activeBankDetail.toLowerCase()
      );
    }

    if (kpiFilterStatus) {
      list = list.filter((app) => {
        const s = String(app.status || '').toLowerCase().trim();
        if (kpiFilterStatus === 'processing') return !['rejected', 'not interested'].includes(s) && !CLOSED_STATUSES.includes(s) && !s.includes('interview') && !s.includes('doc');
        if (kpiFilterStatus === 'interview') return s.includes('interview');
        if (kpiFilterStatus === 'document') return s.includes('doc') || s.includes('verify');
        if (kpiFilterStatus === 'selected') return CLOSED_STATUSES.includes(s) || s === 'selected';
        if (kpiFilterStatus === 'rejected') return ['rejected', 'not interested', 'cancelled'].includes(s);
        return true;
      });
    }

    if (detailStatusFilter !== 'all') {
      list = list.filter((app) => {
        const s = String(app.status || '').toLowerCase().trim();
        if (detailStatusFilter === 'rejected') return ['rejected', 'not interested'].includes(s);
        if (detailStatusFilter === 'selected') return CLOSED_STATUSES.includes(s) || s === 'selected';
        if (detailStatusFilter === 'interview') return s.includes('interview');
        if (detailStatusFilter === 'processing') return !['rejected', 'not interested'].includes(s) && !CLOSED_STATUSES.includes(s) && !s.includes('interview');
        return true;
      });
    }

    if (detailDateFilter !== 'all') {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const yesterdayStart = todayStart - 86400000;
      const last7DaysStart = todayStart - 7 * 86400000;

      list = list.filter((app) => {
        const appDate = new Date(app.appliedAt || app.createdAt || 0).getTime();
        if (detailDateFilter === 'today') return appDate >= todayStart;
        if (detailDateFilter === 'yesterday') return appDate >= yesterdayStart && appDate < todayStart;
        if (detailDateFilter === 'last7') return appDate >= last7DaysStart;
        return true;
      });
    }

    if (detailSearch.trim()) {
      const q = detailSearch.toLowerCase().trim();
      list = list.filter((app) => {
        const name = String(app.candidateName || app.candidateDetails?.name || '').toLowerCase();
        const mobile = String(app.candidateMobile || app.candidateDetails?.mobile || '').toLowerCase();
        const email = String(app.candidateEmail || app.candidateDetails?.email || '').toLowerCase();
        const role = String(app.jobTitle || '').toLowerCase();
        return name.includes(q) || mobile.includes(q) || email.includes(q) || role.includes(q);
      });
    }

    return list;
  }, [clientFilteredApplications, activeBankDetail, kpiFilterStatus, detailStatusFilter, detailDateFilter, detailSearch]);

  const handleOpenBank = (bankName) => {
    setActiveBankDetail(bankName);
    setKpiFilterStatus(null);
    setDetailSearch('');
    setDetailDateFilter('all');
    setDetailStatusFilter('all');
  };

  const handleOpenKpi = (statusKey) => {
    setKpiFilterStatus(statusKey);
    setActiveBankDetail(null);
    setDetailSearch('');
    setDetailDateFilter('all');
    setDetailStatusFilter('all');
  };

  // Client Accounts Handlers
  const handleOpenAddClient = () => {
    setEditingClient(null);
    setClientForm({ name: '', email: '', mobile: '', password: '' });
    setAddEditModalVisible(true);
  };

  const handleOpenEditClient = (client) => {
    setEditingClient(client);
    setClientForm({
      name: client.name || '',
      email: client.email || '',
      mobile: client.mobile || '',
      password: '',
    });
    setAddEditModalVisible(true);
  };

  const handleSaveClient = async () => {
    if (!clientForm.name.trim() || !clientForm.email.trim()) {
      Alert.alert('Validation Error', 'Client name and email address are required.');
      return;
    }

    setSavingClient(true);
    try {
      if (editingClient) {
        await clientService.updateClient(editingClient.id || editingClient._id, clientForm);
        Alert.alert('Success', 'Client details updated successfully.');
      } else {
        if (!clientForm.password.trim()) {
          Alert.alert('Validation Error', 'Password is required for new client accounts.');
          setSavingClient(false);
          return;
        }
        await clientService.createClient(clientForm);
        Alert.alert('Success', 'Client login created successfully.');
      }
      setAddEditModalVisible(false);
      loadData();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save client');
    } finally {
      setSavingClient(false);
    }
  };

  const handleOpenBankAccess = (client) => {
    setAccessClient(client);
    setSelectedBanks(Array.isArray(client.allowedBanks) ? [...client.allowedBanks] : []);
    setAccessModalVisible(true);
  };

  const toggleBankSelection = (bankName) => {
    setSelectedBanks((prev) =>
      prev.includes(bankName) ? prev.filter((b) => b !== bankName) : [...prev, bankName]
    );
  };

  const handleSaveBankAccess = async () => {
    if (!accessClient) return;
    setSavingAccess(true);
    try {
      await clientService.updateClientBanks(accessClient.id || accessClient._id, {
        allowedBanks: selectedBanks,
        allowedJobs: accessClient.allowedJobs || [],
      });
      Alert.alert('Access Updated', `Bank access updated for ${accessClient.name}.`);
      setAccessModalVisible(false);
      loadData();
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to update access');
    } finally {
      setSavingAccess(false);
    }
  };

  const handleDeleteClient = (client) => {
    Alert.alert(
      'Delete Client Account',
      `Are you sure you want to delete ${client.name}? They will no longer be able to log in.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await clientService.deleteClient(client.id || client._id);
              Alert.alert('Deleted', 'Client account removed.');
              loadData();
            } catch (err) {
              Alert.alert('Error', err.message || 'Failed to delete client');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading Client Dashboard...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Sub-tab Pill Switcher */}
      <View style={styles.subTabRow}>
        <TouchableOpacity
          style={[styles.subTabBtn, subTab === 'pipeline' && styles.subTabBtnActive]}
          onPress={() => setSubTab('pipeline')}
          activeOpacity={0.7}
        >
          <Text style={[styles.subTabBtnText, subTab === 'pipeline' && styles.subTabBtnTextActive]}>
            Live Pipeline View
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subTabBtn, subTab === 'accounts' && styles.subTabBtnActive]}
          onPress={() => setSubTab('accounts')}
          activeOpacity={0.7}
        >
          <Text style={[styles.subTabBtnText, subTab === 'accounts' && styles.subTabBtnTextActive]}>
            Client Accounts ({clients.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0284c7']} />}
        showsVerticalScrollIndicator={false}
      >
        {subTab === 'pipeline' ? (
          /* ======================================================== */
          /* TAB 1: LIVE PIPELINE VIEW (EXACT USER SCREENSHOT)        */
          /* ======================================================== */
          activeBankDetail || kpiFilterStatus ? (
            /* Dedicated Bank Page */
            <View>
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => {
                  setActiveBankDetail(null);
                  setKpiFilterStatus(null);
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.backBtnText}>← Back to All Banks</Text>
              </TouchableOpacity>

              {(() => {
                const theme = activeBankDetail ? getBankTheme(activeBankDetail) : { bg: '#0f172a', border: '#1e293b' };
                const logo = activeBankDetail ? getBankLogo(activeBankDetail) : require('../../assets/images/logo.png');

                return (
                  <View style={[styles.detailHeroBanner, { backgroundColor: theme.bg, borderColor: theme.border }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={styles.detailLogoBox}>
                        <Image source={logo} style={styles.detailLogo} resizeMode="contain" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.detailBankTitle}>{activeBankDetail || 'Banking Sector'}</Text>
                        <Text style={styles.detailBankSub}>
                          {kpiFilterStatus ? `Filtered by ${kpiFilterStatus.toUpperCase()} stage` : 'Official Banking Partner Candidate Pipeline'}
                        </Text>
                      </View>
                      <View style={styles.detailCountBadge}>
                        <Text style={styles.detailCountText}>{detailCandidates.length} Candidates</Text>
                      </View>
                    </View>
                  </View>
                );
              })()}

              <View style={styles.dateFilterRow}>
                {[
                  { key: 'all', label: 'All' },
                  { key: 'today', label: 'Today' },
                  { key: 'yesterday', label: 'Yesterday 🟡' },
                  { key: 'last7', label: 'Last 7D' },
                ].map((d) => (
                  <TouchableOpacity
                    key={d.key}
                    style={[styles.dateFilterBtn, detailDateFilter === d.key && styles.dateFilterBtnActive]}
                    onPress={() => setDetailDateFilter(d.key)}
                  >
                    <Text style={[styles.dateFilterText, detailDateFilter === d.key && styles.dateFilterTextActive]}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={styles.searchInput}
                placeholder="Search candidate name, mobile, role..."
                placeholderTextColor="#94a3b8"
                value={detailSearch}
                onChangeText={setDetailSearch}
              />

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                {['all', 'processing', 'interview', 'selected', 'rejected'].map((st) => (
                  <TouchableOpacity
                    key={st}
                    style={[styles.statusPill, detailStatusFilter === st && styles.statusPillActive]}
                    onPress={() => setDetailStatusFilter(st)}
                  >
                    <Text style={[styles.statusPillText, detailStatusFilter === st && styles.statusPillTextActive]}>
                      {st.charAt(0).toUpperCase() + st.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {detailCandidates.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>No candidates found</Text>
                  <Text style={styles.emptySub}>No applications match your current filters for this bank.</Text>
                </View>
              ) : (
                detailCandidates.map((app, idx) => (
                  <View key={app.id || idx} style={styles.candidateCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={styles.candidateName}>{app.candidateName || 'Applicant'}</Text>
                        <Text style={styles.candidateMeta}>
                          {app.candidateEmail} {app.candidateMobile ? `• ${app.candidateMobile}` : ''}
                        </Text>
                      </View>
                      <View style={[styles.badgePill, { backgroundColor: '#dcfce7' }]}>
                        <Text style={[styles.badgePillText, { color: '#15803d' }]}>
                          {String(app.status || 'applied').toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.jobBox}>
                      <Text style={styles.jobBoxTitle}>{app.jobTitle || 'Banking Associate'}</Text>
                      <Text style={styles.jobBoxCompany}>{app.companyName || 'Corporate Bank'}</Text>
                    </View>

                    <View style={styles.cardDivider} />

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 11, color: '#64748b' }}>
                        Applied: {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : 'Recent'}
                      </Text>
                      {app.candidateMobile ? (
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <TouchableOpacity
                            style={styles.callBtn}
                            onPress={() => Linking.openURL(`tel:${app.candidateMobile}`)}
                          >
                            <Text style={styles.callBtnText}>📞 Call</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.callBtn, { backgroundColor: '#25D366' }]}
                            onPress={() => Linking.openURL(`https://wa.me/91${app.candidateMobile.replace(/\D/g, '')}`)}
                          >
                            <Text style={[styles.callBtnText, { color: '#fff' }]}>💬 WA</Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : (
            /* Main Pipeline View matching screenshot */
            <View>
              {/* Preview Client Selector */}
              <View style={styles.previewSelectorCard}>
                <Text style={styles.previewLabel}>Filter View By Client:</Text>
                <TouchableOpacity
                  style={styles.previewSelectorBtn}
                  onPress={() => setClientPickerVisible(true)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.previewSelectorBtnText} numberOfLines={1}>
                    {selectedPreviewClient
                      ? `👤 ${selectedPreviewClient.name} (${allowedBanksForPreview.length} Banks)`
                      : '🌟 All Corporate Banks (Full Pipeline)'}
                  </Text>
                  <Text style={styles.previewChevron}>▼</Text>
                </TouchableOpacity>
              </View>

              {/* 1. Dark Hero Banner matching exact screenshot */}
              <View style={styles.heroBannerCard}>
                <View style={styles.heroBuildingIconBox}>
                  <Text style={{ fontSize: 24 }}>🏛️</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text style={styles.heroTitle}>Client Dashboard</Text>
                    <View style={styles.bankingSectorPill}>
                      <Text style={styles.bankingSectorText}>BANKING SECTOR</Text>
                    </View>
                  </View>
                  <Text style={styles.heroSubtitle}>
                    Click any Bank below to enter its applicant pipeline and review candidate statuses.
                  </Text>
                </View>
              </View>

              {/* 2. 6 KPI Cards in 2x3 Grid matching exact screenshot */}
              <View style={styles.kpiGrid}>
                {/* Card 1: Total Banking Apps */}
                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }]}
                  onPress={() => handleOpenKpi('all')}
                  activeOpacity={0.8}
                >
                  <View style={styles.kpiCardTopRow}>
                    <Text style={[styles.kpiCardTitle, { color: '#1d4ed8' }]}>Total Banking Apps</Text>
                    <View style={[styles.kpiIconBox, { backgroundColor: '#dbeafe' }]}>
                      <Text style={{ fontSize: 13 }}>⚖️</Text>
                    </View>
                  </View>
                  <Text style={[styles.kpiCardValue, { color: '#1d4ed8' }]}>{kpis.total}</Text>
                  <View style={styles.kpiCardBottomRow}>
                    <Text style={[styles.kpiCardSublabel, { color: '#2563eb' }]}>All Openings</Text>
                    <Text style={[styles.kpiCardViewLink, { color: '#2563eb' }]}>View ›</Text>
                  </View>
                </TouchableOpacity>

                {/* Card 2: Processing */}
                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#fefce8', borderColor: '#fef08a' }]}
                  onPress={() => handleOpenKpi('processing')}
                  activeOpacity={0.8}
                >
                  <View style={styles.kpiCardTopRow}>
                    <Text style={[styles.kpiCardTitle, { color: '#854d0e' }]}>Processing</Text>
                    <View style={[styles.kpiIconBox, { backgroundColor: '#fef3c7' }]}>
                      <Text style={{ fontSize: 13 }}>⏱️</Text>
                    </View>
                  </View>
                  <Text style={[styles.kpiCardValue, { color: '#b45309' }]}>{kpis.processing}</Text>
                  <View style={styles.kpiCardBottomRow}>
                    <Text style={[styles.kpiCardSublabel, { color: '#b45309' }]}>Screening stage</Text>
                    <Text style={[styles.kpiCardViewLink, { color: '#b45309' }]}>View ›</Text>
                  </View>
                </TouchableOpacity>

                {/* Card 3: Interviews */}
                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#faf5ff', borderColor: '#e9d5ff' }]}
                  onPress={() => handleOpenKpi('interview')}
                  activeOpacity={0.8}
                >
                  <View style={styles.kpiCardTopRow}>
                    <Text style={[styles.kpiCardTitle, { color: '#6b21a8' }]}>Interviews</Text>
                    <View style={[styles.kpiIconBox, { backgroundColor: '#f3e8ff' }]}>
                      <Text style={{ fontSize: 13 }}>📅</Text>
                    </View>
                  </View>
                  <Text style={[styles.kpiCardValue, { color: '#7c3aed' }]}>{kpis.interview}</Text>
                  <View style={styles.kpiCardBottomRow}>
                    <Text style={[styles.kpiCardSublabel, { color: '#7c3aed' }]}>Live rounds</Text>
                    <Text style={[styles.kpiCardViewLink, { color: '#7c3aed' }]}>View ›</Text>
                  </View>
                </TouchableOpacity>

                {/* Card 4: Documents */}
                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#ecfeff', borderColor: '#a5f3fc' }]}
                  onPress={() => handleOpenKpi('document')}
                  activeOpacity={0.8}
                >
                  <View style={styles.kpiCardTopRow}>
                    <Text style={[styles.kpiCardTitle, { color: '#0e7490' }]}>Documents</Text>
                    <View style={[styles.kpiIconBox, { backgroundColor: '#cffafe' }]}>
                      <Text style={{ fontSize: 13 }}>📋</Text>
                    </View>
                  </View>
                  <Text style={[styles.kpiCardValue, { color: '#0891b2' }]}>{kpis.documents}</Text>
                  <View style={styles.kpiCardBottomRow}>
                    <Text style={[styles.kpiCardSublabel, { color: '#0891b2' }]}>Verification</Text>
                    <Text style={[styles.kpiCardViewLink, { color: '#0891b2' }]}>View ›</Text>
                  </View>
                </TouchableOpacity>

                {/* Card 5: Selected */}
                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}
                  onPress={() => handleOpenKpi('selected')}
                  activeOpacity={0.8}
                >
                  <View style={styles.kpiCardTopRow}>
                    <Text style={[styles.kpiCardTitle, { color: '#15803d' }]}>Selected</Text>
                    <View style={[styles.kpiIconBox, { backgroundColor: '#dcfce7' }]}>
                      <Text style={{ fontSize: 13 }}>🔄</Text>
                    </View>
                  </View>
                  <Text style={[styles.kpiCardValue, { color: '#15803d' }]}>{kpis.selected}</Text>
                  <View style={styles.kpiCardBottomRow}>
                    <Text style={[styles.kpiCardSublabel, { color: '#16a34a' }]}>Offered / Joined</Text>
                    <Text style={[styles.kpiCardViewLink, { color: '#16a34a' }]}>View ›</Text>
                  </View>
                </TouchableOpacity>

                {/* Card 6: Rejected */}
                <TouchableOpacity
                  style={[styles.kpiCard, { backgroundColor: '#fef2f2', borderColor: '#fecaca' }]}
                  onPress={() => handleOpenKpi('rejected')}
                  activeOpacity={0.8}
                >
                  <View style={styles.kpiCardTopRow}>
                    <Text style={[styles.kpiCardTitle, { color: '#991b1b' }]}>Rejected</Text>
                    <View style={[styles.kpiIconBox, { backgroundColor: '#fee2e2' }]}>
                      <Text style={{ fontSize: 13 }}>🛑</Text>
                    </View>
                  </View>
                  <Text style={[styles.kpiCardValue, { color: '#b91c1c' }]}>{kpis.rejected}</Text>
                  <View style={styles.kpiCardBottomRow}>
                    <Text style={[styles.kpiCardSublabel, { color: '#dc2626' }]}>Archived</Text>
                    <Text style={[styles.kpiCardViewLink, { color: '#dc2626' }]}>View ›</Text>
                  </View>
                </TouchableOpacity>
              </View>

              {/* 3. Section Heading matching exact screenshot */}
              <View style={styles.sectionHeaderWrap}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Text style={styles.sectionTitleText}>🏛️ Select a Bank to View Candidates</Text>
                  <View style={styles.banksCountPill}>
                    <Text style={styles.banksCountPillText}>🏦 {bankGroups.length} Banks</Text>
                  </View>
                </View>
                <Text style={styles.sectionSubText}>
                  Click on any bank card below to open its dedicated page and view all applicant details.
                </Text>
              </View>

              {/* 4. Bank Cards List matching exact screenshot */}
              {bankGroups.map((bank) => {
                const theme = getBankTheme(bank.bankName);

                return (
                  <TouchableOpacity
                    key={bank.bankName}
                    style={[
                      styles.bankCard,
                      {
                        backgroundColor: theme.bg,
                        borderColor: theme.border,
                      },
                    ]}
                    onPress={() => handleOpenBank(bank.bankName)}
                    activeOpacity={0.88}
                  >
                    <View style={styles.bankCardHeader}>
                      <View style={styles.bankCardLogoBox}>
                        <Image source={bank.logo} style={styles.bankCardLogo} resizeMode="contain" />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.bankCardName} numberOfLines={1}>
                          {bank.bankName}
                        </Text>
                        <Text style={styles.bankCardSub}>Banking Partner</Text>
                      </View>
                      <View style={styles.bankAppliedPill}>
                        <Text style={styles.bankAppliedPillText}>{bank.totalCount} Applied</Text>
                      </View>
                    </View>

                    <View style={styles.bankStatusRow}>
                      <View style={[styles.statusChip, { backgroundColor: 'rgba(254, 240, 138, 0.22)' }]}>
                        <Text style={[styles.statusChipText, { color: '#fef08a' }]}>
                          ⏳ Processing: {bank.processing}
                        </Text>
                      </View>
                      <View style={[styles.statusChip, { backgroundColor: 'rgba(233, 213, 255, 0.22)' }]}>
                        <Text style={[styles.statusChipText, { color: '#e9d5ff' }]}>
                          📅 Interview: {bank.interview}
                        </Text>
                      </View>
                      <View style={[styles.statusChip, { backgroundColor: 'rgba(187, 247, 208, 0.25)' }]}>
                        <Text style={[styles.statusChipText, { color: '#bbf7d0', fontWeight: '800' }]}>
                          ✓ Selected: {bank.selected}
                        </Text>
                      </View>
                      {bank.rejected > 0 ? (
                        <View style={[styles.statusChip, { backgroundColor: 'rgba(254, 202, 202, 0.2)' }]}>
                          <Text style={[styles.statusChipText, { color: '#fecaca' }]}>
                            ✕ Rejected: {bank.rejected}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.bankCardFooter}>
                      <Text style={styles.bankCardFooterText}>View Candidates & Status</Text>
                      <View style={styles.footerChevronBox}>
                        <Text style={styles.footerChevronText}>›</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )
        ) : (
          /* ======================================================== */
          /* TAB 2: CLIENT ACCOUNTS MANAGEMENT                         */
          /* ======================================================== */
          <View>
            <View style={styles.accountsHeaderRow}>
              <View>
                <Text style={styles.sectionTitleText}>Client Login Accounts</Text>
                <Text style={styles.sectionSubText}>
                  Create and manage client logins, assign permitted banks.
                </Text>
              </View>
              <TouchableOpacity
                style={styles.addClientBtn}
                onPress={handleOpenAddClient}
                activeOpacity={0.8}
              >
                <Text style={styles.addClientBtnText}>➕ Add Client</Text>
              </TouchableOpacity>
            </View>

            {clients.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>No Client Accounts Yet</Text>
                <Text style={styles.emptySub}>
                  Tap "+ Add Client" to create login credentials for your corporate clients.
                </Text>
              </View>
            ) : (
              clients.map((c) => {
                const assignedCount = Array.isArray(c.allowedBanks) ? c.allowedBanks.length : 0;
                return (
                  <View key={c.id || c._id} style={styles.clientAccountCard}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.clientAccountName}>{c.name}</Text>
                        <Text style={styles.clientAccountMeta}>📧 {c.email}</Text>
                        {c.mobile ? <Text style={styles.clientAccountMeta}>📱 {c.mobile}</Text> : null}
                      </View>
                      <View style={styles.activeClientBadge}>
                        <Text style={styles.activeClientText}>Active Client</Text>
                      </View>
                    </View>

                    <View style={styles.banksAssignedTag}>
                      <Text style={styles.banksAssignedTagText}>
                        🏦 Permitted Banks: {assignedCount === 0 ? 'All Banks' : `${assignedCount} Banks Assigned`}
                      </Text>
                    </View>

                    <View style={styles.cardDivider} />

                    <View style={styles.clientActionsRow}>
                      <TouchableOpacity
                        style={styles.accessActionBtn}
                        onPress={() => handleOpenBankAccess(c)}
                      >
                        <Text style={styles.accessActionText}>🏦 Assign Banks</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.editActionBtn}
                        onPress={() => handleOpenEditClient(c)}
                      >
                        <Text style={styles.editActionText}>✏️ Edit</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.deleteActionBtn}
                        onPress={() => handleDeleteClient(c)}
                      >
                        <Text style={styles.deleteActionText}>🗑️</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* ===================== CLIENT PICKER MODAL ===================== */}
      <Modal visible={clientPickerVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select Client to Preview</Text>
            <ScrollView style={{ maxHeight: 300, marginVertical: 10 }}>
              <TouchableOpacity
                style={[styles.pickerItem, previewClientId === 'all' && styles.pickerItemActive]}
                onPress={() => {
                  setPreviewClientId('all');
                  setClientPickerVisible(false);
                }}
              >
                <Text style={[styles.pickerItemText, previewClientId === 'all' && styles.pickerItemTextActive]}>
                  🌟 All Banks (Full Pipeline)
                </Text>
              </TouchableOpacity>
              {clients.map((c) => (
                <TouchableOpacity
                  key={c.id || c._id}
                  style={[styles.pickerItem, previewClientId === (c.id || c._id) && styles.pickerItemActive]}
                  onPress={() => {
                    setPreviewClientId(c.id || c._id);
                    setClientPickerVisible(false);
                  }}
                >
                  <Text style={[styles.pickerItemText, previewClientId === (c.id || c._id) && styles.pickerItemTextActive]}>
                    👤 {c.name} ({Array.isArray(c.allowedBanks) ? c.allowedBanks.length : 0} Banks)
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.cancelModalBtn}
              onPress={() => setClientPickerVisible(false)}
            >
              <Text style={styles.cancelModalBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ===================== ADD / EDIT CLIENT MODAL ===================== */}
      <Modal visible={addEditModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {editingClient ? 'Edit Client Details' : 'Create New Client Login'}
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="Corporate Client / Contact Name *"
              placeholderTextColor="#94a3b8"
              value={clientForm.name}
              onChangeText={(t) => setClientForm({ ...clientForm, name: t })}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Official Email Address *"
              placeholderTextColor="#94a3b8"
              keyboardType="email-address"
              autoCapitalize="none"
              value={clientForm.email}
              onChangeText={(t) => setClientForm({ ...clientForm, email: t })}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Mobile Number (Optional)"
              placeholderTextColor="#94a3b8"
              keyboardType="phone-pad"
              value={clientForm.mobile}
              onChangeText={(t) => setClientForm({ ...clientForm, mobile: t })}
            />
            <TextInput
              style={styles.modalInput}
              placeholder={editingClient ? 'New Password (leave blank to keep current)' : 'Login Password *'}
              placeholderTextColor="#94a3b8"
              secureTextEntry
              value={clientForm.password}
              onChangeText={(t) => setClientForm({ ...clientForm, password: t })}
            />

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setAddEditModalVisible(false)}
                disabled={savingClient}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSubmitBtn}
                onPress={handleSaveClient}
                disabled={savingClient}
              >
                {savingClient ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalSubmitBtnText}>
                    {editingClient ? 'Save Changes' : 'Create Login'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ===================== ASSIGN BANKS MODAL ===================== */}
      <Modal visible={accessModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Assign Banks & Access</Text>
            <Text style={styles.modalSub}>
              Select which corporate banks <Text style={{ fontWeight: '800', color: '#0f172a' }}>{accessClient?.name}</Text> can access.
            </Text>

            <ScrollView style={{ maxHeight: 320, marginVertical: 10 }}>
              {ALL_BANKS.map((b) => {
                const checked = selectedBanks.includes(b);
                return (
                  <TouchableOpacity
                    key={b}
                    style={[styles.bankCheckboxRow, checked && styles.bankCheckboxRowActive]}
                    onPress={() => toggleBankSelection(b)}
                  >
                    <View style={[styles.checkboxBox, checked && styles.checkboxBoxActive]}>
                      {checked ? <Text style={styles.checkboxCheck}>✓</Text> : null}
                    </View>
                    <Text style={[styles.bankCheckboxText, checked && styles.bankCheckboxTextActive]}>
                      {b}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={styles.modalActionsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setAccessModalVisible(false)}
                disabled={savingAccess}
              >
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalSubmitBtn}
                onPress={handleSaveBankAccess}
                disabled={savingAccess}
              >
                {savingAccess ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalSubmitBtnText}>Save Access</Text>
                )}
              </TouchableOpacity>
            </View>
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
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  subTabRow: {
    flexDirection: 'row',
    backgroundColor: '#0a1120',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    alignItems: 'center',
  },
  subTabBtnActive: {
    backgroundColor: '#0284c7',
  },
  subTabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
  },
  subTabBtnTextActive: {
    color: '#ffffff',
  },
  scrollContent: {
    padding: 14,
    paddingBottom: 40,
  },

  // Preview Selector
  previewSelectorCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
  },
  previewLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  previewSelectorBtn: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  previewSelectorBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0f172a',
    flex: 1,
  },
  previewChevron: {
    fontSize: 11,
    color: '#64748b',
    marginLeft: 6,
  },

  // 1. Dark Hero Banner
  heroBannerCard: {
    backgroundColor: '#0c1424',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#1e293b',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
  },
  heroBuildingIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#1d4ed8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
  },
  bankingSectorPill: {
    backgroundColor: 'rgba(37, 99, 235, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.4)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  bankingSectorText: {
    color: '#60a5fa',
    fontSize: 10,
    fontWeight: '800',
  },
  heroSubtitle: {
    fontSize: 11.5,
    color: '#94a3b8',
    marginTop: 4,
    lineHeight: 16,
  },

  // 2. 6 KPI Cards in 2x3 Grid
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  kpiCard: {
    flex: 1,
    minWidth: '47%',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1.5,
  },
  kpiCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  kpiCardTitle: {
    fontSize: 12,
    fontWeight: '800',
  },
  kpiIconBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiCardValue: {
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 28,
  },
  kpiCardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  kpiCardSublabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  kpiCardViewLink: {
    fontSize: 10.5,
    fontWeight: '800',
  },

  // 3. Section Title
  sectionHeaderWrap: {
    marginBottom: 12,
  },
  sectionTitleText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  banksCountPill: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  banksCountPillText: {
    color: '#1d4ed8',
    fontSize: 11,
    fontWeight: '800',
  },
  sectionSubText: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 3,
  },

  // 4. Bank Cards
  bankCard: {
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    marginBottom: 14,
    elevation: 3,
  },
  bankCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  bankCardLogoBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bankCardLogo: {
    width: 38,
    height: 38,
  },
  bankCardName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
  bankCardSub: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
  },
  bankAppliedPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  bankAppliedPillText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  bankStatusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bankCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.15)',
    paddingTop: 10,
  },
  bankCardFooterText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12,
    fontWeight: '700',
  },
  footerChevronBox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerChevronText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
    lineHeight: 16,
  },

  // Drilldown Styles
  backBtn: {
    marginBottom: 10,
    paddingVertical: 4,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0284c7',
  },
  detailHeroBanner: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    marginBottom: 14,
  },
  detailLogoBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailLogo: {
    width: 36,
    height: 36,
  },
  detailBankTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#ffffff',
  },
  detailBankSub: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
  },
  detailCountBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  detailCountText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  dateFilterRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  dateFilterBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  dateFilterBtnActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  dateFilterText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  dateFilterTextActive: {
    color: '#fff',
  },
  searchInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0f172a',
    marginBottom: 10,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginRight: 6,
  },
  statusPillActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  statusPillTextActive: {
    color: '#fff',
  },
  candidateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
    elevation: 1,
  },
  candidateName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  candidateMeta: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 2,
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgePillText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  jobBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
  },
  jobBoxTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  jobBoxCompany: {
    fontSize: 11,
    color: '#64748b',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 8,
  },
  callBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  callBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  emptySub: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
  },

  // Accounts Tab
  accountsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  addClientBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addClientBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  clientAccountCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
  },
  clientAccountName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  clientAccountMeta: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  activeClientBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  activeClientText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803d',
  },
  banksAssignedTag: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  banksAssignedTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  clientActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  accessActionBtn: {
    flex: 1,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  accessActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  editActionBtn: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  editActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
  },
  deleteActionBtn: {
    backgroundColor: '#fee2e2',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteActionText: {
    fontSize: 12,
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 20,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
    marginBottom: 12,
  },
  modalInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0f172a',
    marginBottom: 10,
  },
  modalActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  modalSubmitBtn: {
    flex: 1,
    backgroundColor: '#0284c7',
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalSubmitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  pickerItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 4,
    backgroundColor: '#f8fafc',
  },
  pickerItemActive: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  pickerItemText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  pickerItemTextActive: {
    color: '#1d4ed8',
    fontWeight: '800',
  },
  cancelModalBtn: {
    backgroundColor: '#f1f5f9',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
  },
  cancelModalBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  bankCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 6,
    backgroundColor: '#f8fafc',
  },
  bankCheckboxRowActive: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    marginRight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  checkboxCheck: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
  },
  bankCheckboxText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  bankCheckboxTextActive: {
    color: '#0f172a',
    fontWeight: '800',
  },
});
