import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Image,
  Share,
  Clipboard,
  Alert,
} from 'react-native';
import jobService from '../../services/jobService';
import itTrainingService from '../../services/itTrainingService';

const BANK_LOGOS = {
  'kotak': require('../../assets/images/logos/kotak_bank.png'),
  'hdfc': require('../../assets/images/logos/Hdfc.jpg'),
  'axis': require('../../assets/images/logos/axis_bank.png'),
  'bandhan': require('../../assets/images/logos/bandhan_bank.png'),
  'idfc': require('../../assets/images/logos/idfc_first_bank.png'),
  'aditya': require('../../assets/images/logos/aditya_birla.jpg'),
  'mahindra': require('../../assets/images/logos/mahindra_finance.png'),
  'tata': require('../../assets/images/logos/tata_aig.png'),
  'yes': require('../../assets/images/logos/Yes_Bank_Logo.jpg'),
  'suryoday': require('../../assets/images/logos/suryoday.webp'),
  'hero': require('../../assets/images/logos/hero_housing_finance.webp'),
};

const getBankLogo = (name) => {
  const n = String(name || '').toLowerCase();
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

export default function HrJobOpeningsScreen({ currentUser, initialTab = 'banking' }) {
  const [activeTab, setActiveTab] = useState(initialTab || 'banking'); // 'banking' | 'it'
  const [jobs, setJobs] = useState([]);
  const [itPrograms, setItPrograms] = useState([]);
  const [ficCompanies, setFicCompanies] = useState([
    { id: 'b1', name: 'Axis Bank' },
    { id: 'b2', name: 'IDFC First Bank' },
    { id: 'b3', name: 'Kotak Mahindra Bank' },
    { id: 'b4', name: 'Bandhan Bank' },
    { id: 'b5', name: 'Aditya Birla Capital' },
  ]);
  const [showFicBankLinks, setShowFicBankLinks] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Sync activeTab when initialTab changes from parent
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const referralCode = currentUser?.referralCode || '';
  const portalBaseUrl = 'https://jobs.forgeindiaconnect.in';

  const loadData = useCallback(async () => {
    try {
      const [jobsData, itData, companiesData] = await Promise.all([
        jobService.getJobs().catch(() => []),
        itTrainingService.getItProcesses().catch(() => []),
        fetch('https://api.jobs.forgeindiaconnect.in/api/companies').then(r => (r.ok ? r.json() : [])).catch(() => []),
      ]);
      setJobs(Array.isArray(jobsData) ? jobsData : []);
      setItPrograms(Array.isArray(itData) ? itData : []);
      if (Array.isArray(companiesData) && companiesData.length > 0) {
        const priorityMap = {
          'Axis Bank': 1, 'IDFC First Bank': 2, 'Kotak Mahindra Bank': 3,
          'Bandhan Bank': 4, 'Aditya Birla Capital': 5, 'HDFC Bank': 6,
          'Mahindra Finance': 7, 'Tata AIG': 8, 'Yes Bank': 9,
          'Suryoday Bank': 10, 'Hero Housing Finance': 11,
        };
        const sorted = [...companiesData].sort((a, b) => {
          const oa = a.displayOrder !== undefined && a.displayOrder !== null && a.displayOrder !== '' ? Number(a.displayOrder) : (priorityMap[a.name] ?? 99);
          const ob = b.displayOrder !== undefined && b.displayOrder !== null && b.displayOrder !== '' ? Number(b.displayOrder) : (priorityMap[b.name] ?? 99);
          if (oa !== ob) return oa - ob;
          return String(a.name || '').localeCompare(String(b.name || ''));
        });
        setFicCompanies(sorted);
      }
    } catch (err) {
      console.warn('Error loading jobs:', err);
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

  // General Portal Link
  const generalReferralLink = referralCode
    ? portalBaseUrl + '/?ref=' + referralCode
    : portalBaseUrl;

  // Dedicated Banking Jobs Link
  const bankingReferralLink = referralCode
    ? portalBaseUrl + '/?category=banking&ref=' + referralCode
    : portalBaseUrl + '/?category=banking';

  // FIC Banking Training 100% Placement or Refund (Main + Bank-Wise)
  const ficBankingMainLink = referralCode
    ? portalBaseUrl + '/?category=fic_banking_training&ref=' + referralCode
    : portalBaseUrl + '/?category=fic_banking_training';

  const getFicBankingBankLink = (comp) => {
    const bankParam = encodeURIComponent(comp.id || comp.name);
    return referralCode
      ? portalBaseUrl + '/?category=fic_banking_training&bank=' + bankParam + '&ref=' + referralCode
      : portalBaseUrl + '/?category=fic_banking_training&bank=' + bankParam;
  };

  const getFicRoleLink = (job) => {
    const jId = encodeURIComponent(job.id || job._id);
    return referralCode
      ? portalBaseUrl + '/?category=fic_banking_training&job=' + jId + '&ref=' + referralCode
      : portalBaseUrl + '/?category=fic_banking_training&job=' + jId;
  };

  const getFicBankRoles = (comp) => {
    const compId = String(comp?.id || '').trim();
    const cn = String(comp?.name || '').toLowerCase().trim();
    const matchKey = cn.includes('mahindra finance')
      ? 'mahindra finance'
      : cn.includes('kotak')
      ? 'kotak'
      : cn.includes('aditya')
      ? 'aditya'
      : cn.includes('idfc')
      ? 'idfc'
      : cn.includes('fic hr')
      ? 'fic hr'
      : cn.split(' ')[0];
    return (jobs || []).filter((j) => {
      if (compId && String(j.companyId || '') === compId) return true;
      const jc = String(j.companyName || '').toLowerCase();
      if (!jc || !matchKey) return false;
      if (cn.includes('mahindra finance')) return jc.includes('mahindra') && !jc.includes('kotak');
      if (cn.includes('kotak')) return jc.includes('kotak');
      if (cn.includes('hdfc life')) return jc.includes('hdfc') && jc.includes('life');
      if (cn.includes('hdfc bank')) return jc.includes('hdfc') && !jc.includes('life');
      return jc.includes(matchKey);
    });
  };

  const shareFicRoleLink = async (job, comp) => {
    try {
      const link = getFicRoleLink(job);
      const msg =
        '🏦 ' + (comp?.name || job.companyName) + ' — ' + job.title +
        '\n\n👉 View Paid Process & Apply Directly: ' + link +
        (referralCode ? '\nReferral Code: ' + referralCode : '');
      await Share.share({ message: msg });
    } catch (err) {
      console.warn(err);
    }
  };

  const shareFicBankingLink = async (comp = null) => {
    try {
      const link = comp ? getFicBankingBankLink(comp) : ficBankingMainLink;
      const msg = comp
        ? '🏦 FIC Banking Training — 100% Placement or Refund (' + comp.name + ')\n\n👉 View ' + comp.name + ' Program Roadmap & Apply: ' + link + (referralCode ? '\nReferral Code: ' + referralCode : '')
        : '🏦 FIC Banking Training — 100% Placement or Refund\n\nExplore partner banks & apply directly:\n👉 ' + link + (referralCode ? '\nReferral Code: ' + referralCode : '');
      await Share.share({ message: msg });
    } catch (err) {
      console.warn(err);
    }
  };

  const handleCopy = (text, id) => {
    if (Clipboard && Clipboard.setString) {
      Clipboard.setString(text);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
    Alert.alert('Link Copied!', 'Referral link copied to clipboard.\n' + text);
  };

  const shareGeneralOnWhatsApp = async () => {
    try {
      const msg = '🔥 Looking for High-Paying Banking & IT Jobs in 2026?\n\n' +
        'Apply directly through Forge India Connect across top partner banks (Axis, HDFC, Kotak, Bandhan, Suryoday, IDFC) & IT MNCs!\n\n' +
        '👉 Browse all jobs and apply here: ' + generalReferralLink + '\n' +
        (referralCode ? 'Referral Code: ' + referralCode + '\n\n' : '') +
        '100% Placement Assistance | Direct Interviews';
      await Share.share({ message: msg });
    } catch (err) {
      console.warn(err);
    }
  };

  const shareJobOnWhatsApp = async (job) => {
    try {
      const jobLink = referralCode
        ? portalBaseUrl + '/?job=' + job.id + '&ref=' + referralCode
        : portalBaseUrl + '/?job=' + job.id;

      const salaryText = job.salary ? '💰 Salary: ' + job.salary + '\n' : '';
      const locText = job.location ? '📍 Location: ' + job.location + '\n' : '';

      const msg = '🔥 Urgent Opening: ' + (job.title || 'Banking Role') + ' at ' + (job.companyName || 'Top Bank') + '!\n\n' +
        locText +
        salaryText +
        '🎯 Experience: ' + (job.experience || 'Freshers / Experienced') + '\n' +
        '🎓 Qualification: ' + (job.education || 'Graduate / Any Degree') + '\n\n' +
        '👉 Apply directly via official portal: ' + jobLink + '\n' +
        (referralCode ? 'Referral Code: ' + referralCode + '\n\n' : '') +
        'Fast Track Hiring | Apply Immediately!';

      await Share.share({ message: msg });
    } catch (err) {
      console.warn(err);
    }
  };

  const shareItOnWhatsApp = async (prog) => {
    try {
      const progLink = referralCode
        ? portalBaseUrl + '/?job=' + prog.id + '&ref=' + referralCode
        : portalBaseUrl + '/?job=' + prog.id;

      const procTag = prog.processName ? ` (${prog.processName.toUpperCase()})` : '';
      const roleTitle = `${prog.role || prog.title || 'Software Engineer Trainee'}${procTag}`;
      const trackTitle = prog.programTitle || prog.programName || 'FIC IT Placement Programme';
      const compName = prog.itCategory === 'Course'
        ? 'FIC IT Courses'
        : prog.itCategory === 'Internship'
        ? 'FIC Free IT Internship'
        : prog.itCategory === 'Fast Track'
        ? 'FIC Fast Track IT Training'
        : 'FIC IT Training & Placement';

      const msg = '🎓 ' + compName + ': ' + roleTitle + '!\n\n' +
        '📚 Track: ' + trackTitle + '\n' +
        '⏱️ Duration: ' + (prog.trainingPeriod || '6 Months') + '\n' +
        '💰 Package: ' + (prog.salary || '₹3.0 LPA - ₹6.0 LPA') + '\n\n' +
        '👉 Register & Apply here: ' + progLink + '\n' +
        (referralCode ? 'Referral Code: ' + referralCode + '\n\n' : '') +
        'Limited Seats | Register Today!';

      await Share.share({ message: msg });
    } catch (err) {
      console.warn(err);
    }
  };

  const filteredJobs = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    if (activeTab === 'banking') {
      return jobs.filter((j) => {
        if (!q) return true;
        return (
          (j.title && j.title.toLowerCase().includes(q)) ||
          (j.companyName && j.companyName.toLowerCase().includes(q)) ||
          (j.location && j.location.toLowerCase().includes(q))
        );
      });
    } else {
      return itPrograms.filter((p) => {
        if (!q) return true;
        return (
          (p.role && p.role.toLowerCase().includes(q)) ||
          (p.programTitle && p.programTitle.toLowerCase().includes(q)) ||
          (p.processName && p.processName.toLowerCase().includes(q)) ||
          (p.itCategory && p.itCategory.toLowerCase().includes(q)) ||
          (p.programName && p.programName.toLowerCase().includes(q)) ||
          (p.title && p.title.toLowerCase().includes(q)) ||
          (p.location && p.location.toLowerCase().includes(q))
        );
      });
    }
  }, [jobs, itPrograms, activeTab, searchTerm]);

  return (
    <View style={styles.container}>
      {/* Referral Link Quick Share Card */}
      <View style={styles.referralCard}>
        <View style={styles.referralHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.referralTitle}>Your Referral Link & Code</Text>
            <Text style={styles.referralSub}>
              Share dedicated job links with candidates. Anyone who applies via your link will be automatically tracked under your account.
            </Text>
          </View>
          <View style={styles.codeBadge}>
            <Text style={styles.codeLabel}>CODE</Text>
            <Text style={styles.codeText}>{referralCode || 'HR'}</Text>
          </View>
        </View>

        <View style={styles.referralActions}>
          <TouchableOpacity
            style={[styles.copyBtn, { backgroundColor: '#059669' }]}
            onPress={() => handleCopy(bankingReferralLink, 'banking')}
            activeOpacity={0.8}
          >
            <Text style={styles.copyBtnText}>
              {copiedId === 'banking' ? '✓ Copied!' : '🏦 Copy Banking Link'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.copyBtn}
            onPress={() => handleCopy(generalReferralLink, 'general')}
            activeOpacity={0.8}
          >
            <Text style={styles.copyBtnText}>
              {copiedId === 'general' ? '✓ Copied!' : '📋 All-Jobs Link'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.whatsappBtn}
            onPress={() => {
              const msg = '🔥 Looking for High-Paying Banking Jobs in 2026?\n\n' +
                'Apply directly across top partner banks (Axis, HDFC, Kotak, Bandhan, Suryoday, IDFC)!\n\n' +
                '👉 Browse & apply directly here: ' + bankingReferralLink + '\n' +
                (referralCode ? 'Referral Code: ' + referralCode + '\n\n' : '') +
                '100% Placement Assistance | Direct Interviews';
              Share.share({ message: msg }).catch(console.warn);
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.whatsappBtnText}>💬 WhatsApp</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBox}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search job title, bank, or location..."
          placeholderTextColor="#94a3b8"
          value={searchTerm}
          onChangeText={setSearchTerm}
          autoCapitalize="none"
          returnKeyType="search"
          blurOnSubmit={false}
        />
        {searchTerm ? (
          <TouchableOpacity onPress={() => setSearchTerm('')}>
            <Text style={styles.clearText}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Type Toggle Tabs */}
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tabChip, activeTab === 'banking' && styles.tabChipActive]}
          onPress={() => setActiveTab('banking')}
        >
          <Text style={[styles.tabChipText, activeTab === 'banking' && styles.tabChipTextActive]}>
            🏦 Bank Jobs ({jobs.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabChip, activeTab === 'it' && styles.tabChipActive]}
          onPress={() => setActiveTab('it')}
        >
          <Text style={[styles.tabChipText, activeTab === 'it' && styles.tabChipTextActive]}>
            🎓 IT Jobs ({itPrograms.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0f172a" />
          <Text style={styles.loadingText}>Loading Job Openings...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredJobs}
          ListHeaderComponent={
            activeTab === 'banking' ? (
              <View style={{
                backgroundColor: '#831843',
                borderRadius: 14,
                padding: 14,
                marginBottom: 14,
                borderWidth: 1,
                borderColor: '#be185d',
              }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#fbcfe8', letterSpacing: 0.6 }}>
                  SEPARATE PROGRAM & BANK LINKS
                </Text>
                <Text style={{ fontSize: 14.5, fontWeight: '900', color: '#ffffff', marginTop: 2 }}>
                  🏦 FIC Banking Training 100% placement or Refund
                </Text>
                <Text style={{ fontSize: 11.5, color: '#fce7f3', marginTop: 3, marginBottom: 10 }}>
                  Share the main program link or pick a specific bank link below.
                </Text>

                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                  <TouchableOpacity
                    style={[styles.copyBtn, { backgroundColor: '#ffffff', borderColor: '#ffffff' }]}
                    onPress={() => handleCopy(ficBankingMainLink, 'fic_main')}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.copyBtnText, { color: '#831843' }]}>
                      {copiedId === 'fic_main' ? '✓ Copied!' : '📋 Copy Main Link'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.whatsappBtn}
                    onPress={() => shareFicBankingLink(null)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.whatsappBtnText}>💬 Share Main</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={() => setShowFicBankLinks(prev => !prev)}
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.16)',
                    borderRadius: 8,
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.28)',
                  }}
                >
                  <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: '800' }}>
                    {showFicBankLinks
                      ? `▲ Hide Bank-Wise Links (${ficCompanies.length})`
                      : `▼ Show Bank-Wise Separate Links (${ficCompanies.length} Banks)`}
                  </Text>
                </TouchableOpacity>

                {showFicBankLinks && (
                  <View style={{ marginTop: 10, gap: 8 }}>
                    {ficCompanies.map((comp) => {
                      const bKey = 'fic_bank_' + (comp.id || comp.name);
                      const bUrl = getFicBankingBankLink(comp);
                      const bankRoles = getFicBankRoles(comp);
                      return (
                        <View
                          key={comp.id || comp.name}
                          style={{
                            backgroundColor: 'rgba(0,0,0,0.22)',
                            borderRadius: 10,
                            padding: 10,
                            borderWidth: 1,
                            borderColor: 'rgba(255,255,255,0.18)',
                          }}
                        >
                          <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '800', marginBottom: 6 }}>
                            🏦 {comp.name}
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 8 }}>
                            <TouchableOpacity
                              style={[styles.copyBtn, { backgroundColor: '#ffffff', borderColor: '#ffffff', paddingVertical: 7 }]}
                              onPress={() => handleCopy(bUrl, bKey)}
                              activeOpacity={0.8}
                            >
                              <Text style={[styles.copyBtnText, { color: '#831843', fontSize: 11 }]}>
                                {copiedId === bKey ? '✓ Copied!' : '📋 Copy Bank Link'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.whatsappBtn, { paddingVertical: 7 }]}
                              onPress={() => shareFicBankingLink(comp)}
                              activeOpacity={0.8}
                            >
                              <Text style={[styles.whatsappBtnText, { fontSize: 11 }]}>💬 WhatsApp</Text>
                            </TouchableOpacity>
                          </View>

                          {bankRoles.length > 0 && (
                            <View style={{ marginTop: 9, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.2)', gap: 6 }}>
                              <Text style={{ color: '#fbcfe8', fontSize: 10.5, fontWeight: '800' }}>
                                🎯 ROLE-WISE LINKS ({bankRoles.length}):
                              </Text>
                              {bankRoles.map((roleJob) => {
                                const rKey = 'fic_role_' + (roleJob.id || roleJob._id);
                                const rUrl = getFicRoleLink(roleJob);
                                return (
                                  <View
                                    key={roleJob.id || roleJob._id}
                                    style={{
                                      backgroundColor: 'rgba(255,255,255,0.1)',
                                      borderRadius: 8,
                                      padding: 8,
                                      gap: 6,
                                    }}
                                  >
                                    <Text style={{ color: '#ffffff', fontSize: 12, fontWeight: '700' }}>
                                      • {roleJob.title}
                                      {(() => {
                                        const endD = String(roleJob.ficTrainingOfferEndDate || '').trim();
                                        const istN = new Date(Date.now() + 330 * 60 * 1000);
                                        const tStr = `${istN.getUTCFullYear()}-${String(istN.getUTCMonth() + 1).padStart(2, '0')}-${String(istN.getUTCDate()).padStart(2, '0')}`;
                                        const daysLeft = endD ? Math.round((Date.parse(`${endD}T00:00:00+05:30`) - Date.parse(`${tStr}T00:00:00+05:30`)) / 86400000) : null;
                                        const offerValid = Boolean(roleJob.ficTrainingOfferEnabled && roleJob.ficTrainingOfferFee && (daysLeft === null || isNaN(daysLeft) || daysLeft >= 0));
                                        if (offerValid) {
                                          const rem = daysLeft !== null && !isNaN(daysLeft) ? ` • ${daysLeft === 0 ? 'Ends Today' : `${daysLeft}d left`}` : '';
                                          return ` (🎁 Offer: ${roleJob.ficTrainingOfferFee}${rem})`;
                                        }
                                        return (roleJob.interviewCrackFee || roleJob.trainingFee)
                                          ? ` (${roleJob.interviewCrackFee || roleJob.trainingFee})`
                                          : '';
                                      })()}
                                    </Text>
                                    <View style={{ flexDirection: 'row', gap: 6 }}>
                                      <TouchableOpacity
                                        style={[styles.copyBtn, { backgroundColor: '#ffffff', borderColor: '#ffffff', paddingVertical: 5 }]}
                                        onPress={() => handleCopy(rUrl, rKey)}
                                        activeOpacity={0.8}
                                      >
                                        <Text style={[styles.copyBtnText, { color: '#831843', fontSize: 10.5 }]}>
                                          {copiedId === rKey ? '✓ Copied!' : '📋 Copy Role'}
                                        </Text>
                                      </TouchableOpacity>
                                      <TouchableOpacity
                                        style={[styles.whatsappBtn, { paddingVertical: 5 }]}
                                        onPress={() => shareFicRoleLink(roleJob, comp)}
                                        activeOpacity={0.8}
                                      >
                                        <Text style={[styles.whatsappBtnText, { fontSize: 10.5 }]}>💬 WhatsApp</Text>
                                      </TouchableOpacity>
                                    </View>
                                  </View>
                                );
                              })}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            ) : null
          }
          keyExtractor={(item, idx) => String(item.id || item._id || idx)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0f172a']} />}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📂</Text>
              <Text style={styles.emptyTitle}>No Openings Found</Text>
              <Text style={styles.emptySub}>Try searching with different keywords</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isIt = activeTab === 'it';
            const procTag = isIt && item.processName ? ` (${item.processName.toUpperCase()})` : '';
            const title = isIt
              ? `${item.role || item.programTitle || item.programName || item.title || 'Software Engineer Trainee'}${procTag}`
              : item.title;
            const company = isIt
              ? (item.itCategory === 'Course'
                  ? 'FIC IT Courses'
                  : item.itCategory === 'Internship'
                  ? 'FIC Free IT Internship'
                  : item.itCategory === 'Fast Track'
                  ? 'FIC Fast Track IT Training'
                  : 'FIC IT Training & Placement')
              : (item.companyName || 'Partner Bank');
            const location = item.location || (isIt ? 'PAN INDIA' : 'Multiple Locations');
            const salary = isIt ? (item.salary || item.expectedSalary || '₹3.0 - 6.0 LPA') : (item.salary || 'Best in Industry');
            const logo = getBankLogo(company);
            const directLink = portalBaseUrl + '/?job=' + item.id + (referralCode ? '&ref=' + referralCode : '');

            return (
              <View style={styles.jobCard}>
                <View style={styles.jobCardTop}>
                  <Image source={logo} style={styles.companyLogo} resizeMode="contain" />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.jobTitle} numberOfLines={2}>{title}</Text>
                    <Text style={styles.jobCompany}>
                      {company}{isIt && item.programTitle ? ` • ${item.programTitle}` : ''}
                    </Text>
                    <View style={styles.tagRow}>
                      <View style={styles.locBadge}>
                        <Text style={styles.locText}>📍 {location}</Text>
                      </View>
                      <View style={styles.salaryBadge}>
                        <Text style={styles.salaryText}>💰 {salary}</Text>
                      </View>
                    </View>
                  </View>
                </View>

                {/* Extra Incentive Badge if present */}
                {(item.hrIncentivePaid || item.hrIncentiveFree) ? (
                  <View style={styles.incentiveBanner}>
                    <Text style={styles.incentiveText}>
                      🎁 HR Incentive: ₹{(Number(item.hrIncentivePaid) || Number(item.hrIncentiveFree) || 0).toLocaleString()} per placement
                    </Text>
                  </View>
                ) : null}

                {/* Actions: Copy Link & WhatsApp Share */}
                <View style={styles.jobCardActions}>
                  <TouchableOpacity
                    style={styles.cardCopyBtn}
                    onPress={() => handleCopy(directLink, item.id)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cardCopyText}>
                      {copiedId === item.id ? '✓ Copied' : '📋 Copy Link'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.cardShareBtn}
                    onPress={() => (isIt ? shareItOnWhatsApp(item) : shareJobOnWhatsApp(item))}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.cardShareText}>💬 WhatsApp Share</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  referralCard: {
    backgroundColor: '#0f172a',
    padding: 16,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    gap: 12,
  },
  referralHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  referralTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },
  referralSub: {
    fontSize: 11,
    color: '#94a3b8',
    lineHeight: 16,
    marginTop: 3,
  },
  codeBadge: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3b82f6',
    alignItems: 'center',
  },
  codeLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#60a5fa',
  },
  codeText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  referralActions: {
    flexDirection: 'row',
    gap: 8,
  },
  copyBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#475569',
  },
  copyBtnText: {
    color: '#f8fafc',
    fontSize: 11.5,
    fontWeight: '700',
  },
  whatsappBtn: {
    flex: 1.2,
    backgroundColor: '#16a34a',
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  whatsappBtnText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '700',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 40,
    fontSize: 13,
    color: '#0f172a',
  },
  clearText: {
    color: '#94a3b8',
    fontSize: 14,
    padding: 4,
  },
  tabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 8,
    gap: 8,
  },
  tabChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  tabChipActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  tabChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  tabChipTextActive: {
    color: '#ffffff',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 12,
  },
  jobCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
    gap: 10,
  },
  jobCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  companyLogo: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
  },
  jobTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  jobCompany: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  locBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  locText: {
    fontSize: 10.5,
    color: '#475569',
    fontWeight: '600',
  },
  salaryBadge: {
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  salaryText: {
    fontSize: 10.5,
    color: '#059669',
    fontWeight: '700',
  },
  incentiveBanner: {
    backgroundColor: '#fff7ed',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fed7aa',
  },
  incentiveText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ea580c',
  },
  jobCardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  cardCopyBtn: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  cardCopyText: {
    color: '#334155',
    fontSize: 11,
    fontWeight: '700',
  },
  cardShareBtn: {
    flex: 1.3,
    backgroundColor: '#16a34a',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  cardShareText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  emptySub: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
});
