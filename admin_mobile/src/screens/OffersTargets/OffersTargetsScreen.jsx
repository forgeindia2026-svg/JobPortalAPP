import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image,
  Share,
} from 'react-native';
import offerTargetService from '../../services/offerTargetService';

// Bank logos mapping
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

const getBankLogo = (bankName) => {
  const n = String(bankName || '').toLowerCase();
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

const BANK_THEMES = {
  'bandhan': { color: '#0284c7', bg: '#f0f9ff', border: '#7dd3fc', name: 'Bandhan Bank' },
  'axis': { color: '#831843', bg: '#fdf2f8', border: '#f472b6', name: 'Axis Bank' },
  'suryoday': { color: '#ea580c', bg: '#fff7ed', border: '#fdba74', name: 'Suryoday Small Finance Bank' },
  'hero': { color: '#b91c1c', bg: '#fef2f2', border: '#fca5a5', name: 'Hero Housing Finance' },
  'kotak': { color: '#003366', bg: '#f0f4f8', border: '#93c5fd', name: 'Kotak Mahindra Bank' },
  'idfc': { color: '#991b1b', bg: '#fef2f2', border: '#fca5a5', name: 'IDFC First Bank' },
  'yes': { color: '#0284c7', bg: '#f0f9ff', border: '#7dd3fc', name: 'YES Bank' },
  'hdfc': { color: '#1d4ed8', bg: '#eff6ff', border: '#93c5fd', name: 'HDFC Bank' },
  'icici': { color: '#c2410c', bg: '#fff7ed', border: '#fed7aa', name: 'ICICI Bank' },
  'aditya': { color: '#b91c1c', bg: '#fef2f2', border: '#fca5a5', name: 'Aditya Birla Capital' },
  'mahindra': { color: '#e11d48', bg: '#fff1f2', border: '#fda4af', name: 'Mahindra Finance' },
};

const getBankTheme = (bankName) => {
  const n = String(bankName || '').toLowerCase();
  for (const key of Object.keys(BANK_THEMES)) {
    if (n.includes(key)) return BANK_THEMES[key];
  }
  return { color: '#334155', bg: '#f8fafc', border: '#cbd5e1', name: bankName || 'Bank' };
};

export default function OffersTargetsScreen({ currentUser, onNavigateTab }) {
  const [activeTab, setActiveTab] = useState('combos'); // 'combos' | 'free' | 'progress'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState(null);

  const referralCode = currentUser?.referralCode || '';
  const portalUrl = 'https://jobs.forgeindiaconnect.in';

  const loadProgramData = useCallback(async () => {
    try {
      const res = await offerTargetService.getProgram(currentUser?.id || '');
      setData(res);
    } catch (err) {
      console.warn('Error loading offer targets:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser?.id]);

  useEffect(() => {
    loadProgramData();
  }, [loadProgramData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadProgramData();
  };

  const program = data?.program || {};
  const paidCombos = data?.paidComboSets || [];
  const stats = data?.stats || {};
  const daysRemaining = program.daysRemaining ?? 12;

  // Share referral on WhatsApp
  const handleShare = async (title, details) => {
    try {
      const refUrl = referralCode ? portalUrl + '/?ref=' + referralCode : portalUrl;
      const refLine = referralCode ? 'Referral Code: ' + referralCode + '\n' : '';
      const message = '🔥 Special Banking Placement Drive 2026!\n\n🎯 ' + title + '\n' + details + '\n\n👉 Apply Now: ' + refUrl + '\n' + refLine + 'Forge India Connect';
      await Share.share({ message });
    } catch (err) {
      console.warn(err);
    }
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#ea580c" />
        <Text style={styles.loadingText}>Loading Offers & Targets...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Top Banner Hero */}
      <View style={styles.heroBanner}>
        <View style={styles.heroBadgeRow}>
          <View style={styles.badgeFire}>
            <Text style={styles.badgeFireText}>🔥 SPECIAL DRIVE 2026</Text>
          </View>
          <View style={styles.badgeDays}>
            <Text style={styles.badgeDaysText}>⏳ {daysRemaining} Days Left</Text>
          </View>
        </View>

        <Text style={styles.heroTitle}>{program.programName || 'Special Banking Placement Drive'}</Text>
        <Text style={styles.heroSubtitle}>
          {program.subtitle || 'All 10 Partner Banks Common Drive: Team Target + Brand New TAB / ₹25,000+ Cash Rewards!'}
        </Text>

        {/* Quick Highlights Row */}
        <View style={styles.highlightsRow}>
          <View style={styles.highlightPill}>
            <Text style={styles.highlightPillIcon}>📱</Text>
            <Text style={styles.highlightPillText}>Brand New TAB</Text>
          </View>
          <View style={styles.highlightPill}>
            <Text style={styles.highlightPillIcon}>💰</Text>
            <Text style={styles.highlightPillText}>Up to ₹30,000 Cash</Text>
          </View>
          <View style={styles.highlightPill}>
            <Text style={styles.highlightPillIcon}>🏆</Text>
            <Text style={styles.highlightPillText}>Team Bonus ₹30k</Text>
          </View>
        </View>
      </View>

      {/* Modern Filter Tabs Bar */}
      <View style={styles.tabsHeader}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'combos' && styles.tabBtnActive]}
          onPress={() => setActiveTab('combos')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabBtnText, activeTab === 'combos' && styles.tabBtnTextActive]}>
            ⚡ Paid Combos ({paidCombos.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'free' && styles.tabBtnActive]}
          onPress={() => setActiveTab('free')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabBtnText, activeTab === 'free' && styles.tabBtnTextActive]}>
            🏦 Free Banking
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'progress' && styles.tabBtnActive]}
          onPress={() => setActiveTab('progress')}
          activeOpacity={0.7}
        >
          <Text style={[styles.tabBtnText, activeTab === 'progress' && styles.tabBtnTextActive]}>
            🏆 Progress
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#ea580c']} />}
      >
        {/* TAB 1: PAID COMBOS */}
        {activeTab === 'combos' && (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>🔥 Mega Combo Reward Sets</Text>
            <Text style={styles.sectionSub}>Achieve candidate closures in any combo set to unlock Bumper Rewards!</Text>

            {paidCombos.map((combo, idx) => {
              const completed = combo.completedCount ?? 0;
              const target = combo.targetCount || 3;
              const pct = Math.min(100, Math.round((completed / target) * 100));

              return (
                <View key={combo.id || idx} style={styles.comboCard}>
                  {/* Card Header */}
                  <View style={styles.comboHeader}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.comboBadgeRow}>
                        <View style={styles.comboTagBadge}>
                          <Text style={styles.comboTagText}>SET {idx + 1}</Text>
                        </View>
                        <Text style={styles.comboTargetText}>Target: {target} Hires</Text>
                      </View>
                      <Text style={styles.comboTitle}>{combo.title}</Text>
                    </View>
                    <View style={styles.rewardBox}>
                      <Text style={styles.rewardBoxTitle}>🎁 REWARD</Text>
                      <Text style={styles.rewardBoxAmt}>₹{(combo.rewardAmount || 30000).toLocaleString()}</Text>
                    </View>
                  </View>

                  {/* Reward Detail banner */}
                  <View style={styles.rewardHighlightBox}>
                    <Text style={styles.rewardHighlightText}>
                      🌟 {combo.rewardTitle || 'Brand New TAB or ₹30,000 Cash Rewards'}
                    </Text>
                    <Text style={styles.rewardExtraText}>{combo.extraIncentiveText || '+ Full Candidate Placement Incentives'}</Text>
                  </View>

                  {/* Roles Included */}
                  <View style={styles.rolesBox}>
                    <Text style={styles.rolesHeading}>ELIGIBLE ROLES:</Text>
                    {Array.isArray(combo.roles) ? (
                      combo.roles.map((r, rIdx) => (
                        <View key={rIdx} style={styles.roleItemRow}>
                          <Text style={styles.roleBullet}>✓</Text>
                          <Text style={styles.roleItemText}>{r}</Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.roleItemText}>{String(combo.roles)}</Text>
                    )}
                  </View>

                  {/* Progress Bar */}
                  <View style={styles.progressContainer}>
                    <View style={styles.progressLabelRow}>
                      <Text style={styles.progressLabel}>My Progress:</Text>
                      <Text style={styles.progressValue}>
                        {completed} / {target} Completed ({pct}%)
                      </Text>
                    </View>
                    <View style={styles.progressBarBg}>
                      <View style={[styles.progressBarFill, { width: pct + '%' }]} />
                    </View>
                  </View>

                  {/* Share on WhatsApp CTA */}
                  <TouchableOpacity
                    style={styles.shareBtn}
                    onPress={() => handleShare(combo.title, combo.description || combo.rewardTitle)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.shareBtnText}>📢 Share on WhatsApp with Referral Link</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        {/* TAB 2: FREE BANKING TARGETS */}
        {activeTab === 'free' && (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>🏦 Partner Bank Openings & Targets</Text>
            <Text style={styles.sectionSub}>Target incentives & bonus milestones for each bank opening!</Text>

            {(data?.jobCards && data.jobCards.length > 0
              ? data.jobCards.filter(c => c.enabled !== false)
              : (program.banks || [
                  'Bandhan Bank', 'Axis Bank', 'Suryoday Small Finance Bank',
                  'Kotak Mahindra Bank', 'IDFC First Bank', 'YES Bank',
                  'HDFC Bank', 'ICICI Bank', 'Aditya Birla Capital', 'Mahindra Finance'
                ]).map(b => ({ bankName: b, jobTitle: 'Banking Associate', teamTarget: { targetCount: 20, rewardTitle: '₹30,000 Cash Bonus' } }))
            ).map((card, bIdx) => {
              const bankName = card.bankName || 'Bank';
              const roleTitle = card.jobTitle || card.title || 'Banking Process';
              const themeStyle = getBankTheme(bankName);
              const logo = getBankLogo(bankName);
              const targetCount = card.teamTarget?.targetCount || 20;
              const rewardTitle = card.teamTarget?.rewardTitle || '₹30,000 Cash Bonus';
              const closed = card.totalClosures || 0;

              return (
                <View
                  key={card.jobId || bIdx}
                  style={[
                    styles.bankCard,
                    { borderLeftColor: themeStyle.color, borderLeftWidth: 4 },
                  ]}
                >
                  <View style={styles.bankCardTop}>
                    <Image source={logo} style={styles.bankLogo} resizeMode="contain" />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[styles.bankName, { color: themeStyle.color }]}>{bankName}</Text>
                      <View style={{ alignSelf: 'flex-start', backgroundColor: '#eff6ff', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 }}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#1d4ed8' }}>
                          Role: {roleTitle}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.bankRewardRow}>
                    <View style={styles.bankRewardItem}>
                      <Text style={styles.bankRewardLabel}>Role Target:</Text>
                      <Text style={styles.bankRewardVal}>{targetCount} Hires</Text>
                    </View>
                    <View style={styles.bankRewardItem}>
                      <Text style={styles.bankRewardLabel}>Reward Prize:</Text>
                      <Text style={[styles.bankRewardVal, { color: '#ea580c' }]}>
                        {rewardTitle}
                      </Text>
                    </View>
                    <View style={styles.bankRewardItem}>
                      <Text style={styles.bankRewardLabel}>Closed:</Text>
                      <Text style={[styles.bankRewardVal, { color: '#059669' }]}>
                        {closed} Hires
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.shareBtnSmall}
                    onPress={() => handleShare(`${bankName} - ${roleTitle}`, `Join ${bankName} as ${roleTitle}! Target: ${targetCount} Hires | Reward: ${rewardTitle}`)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.shareBtnSmallText}>📢 Share {roleTitle} Opening</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        {/* TAB 3: PROGRESS & LEADERBOARD */}
        {activeTab === 'progress' && (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>🏆 Drive Progress & Achievements</Text>
            <Text style={styles.sectionSub}>Track team closures, individual milestones, and reward status.</Text>

            {/* Team Progress Card */}
            <View style={styles.kpiCard}>
              <View style={styles.kpiTop}>
                <Text style={styles.kpiIcon}>👥</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.kpiTitle}>Overall Team Placement Drive</Text>
                  <Text style={styles.kpiSubtitle}>Goal: 20 Closures for ₹30,000 Team Mega Pool</Text>
                </View>
              </View>
              <View style={styles.kpiValueRow}>
                <Text style={styles.kpiNumber}>{stats.totalTeamClosed || 0}</Text>
                <Text style={styles.kpiTarget}>/ 20 Achieved</Text>
              </View>
              <View style={styles.progressBarBg}>
                <View
                  style={[
                    styles.progressBarFill,
                    { width: Math.min(100, Math.round(((stats.totalTeamClosed || 0) / 20) * 100)) + '%' },
                  ]}
                />
              </View>
            </View>

            {/* My Closures Card */}
            <View style={styles.kpiCard}>
              <View style={styles.kpiTop}>
                <Text style={styles.kpiIcon}>🎯</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.kpiTitle}>My Individual Closures</Text>
                  <Text style={styles.kpiSubtitle}>
                    {referralCode ? 'Tracked under Referral Code: ' + referralCode : 'Your personal placements in this drive'}
                  </Text>
                </View>
              </View>
              <View style={styles.kpiValueRow}>
                <Text style={styles.kpiNumber}>{stats.totalHrClosed || 0}</Text>
                <Text style={styles.kpiTarget}>Hires Closed</Text>
              </View>
              <Text style={styles.kpiNote}>
                {stats.totalHrClosed >= 3
                  ? '🎉 Congratulations! You have achieved individual reward milestones!'
                  : '💡 Reach 3 closures in any combo set to claim a Brand New Tablet or Cash Prize!'}
              </Text>
            </View>

            {/* Reward Claim Instructions */}
            <View style={styles.infoBox}>
              <Text style={styles.infoBoxTitle}>📌 How to Claim Your Rewards:</Text>
              <Text style={styles.infoBoxText}>1. Enroll candidates using your referral link for eligible banking roles.</Text>
              <Text style={styles.infoBoxText}>2. Once candidates complete joining & document verification, closures are locked.</Text>
              <Text style={styles.infoBoxText}>3. Bonus payout / Brand New Tablet will be handed over during the monthly award ceremony.</Text>
            </View>
          </View>
        )}
      </ScrollView>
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
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
  heroBanner: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  badgeFire: {
    backgroundColor: 'rgba(234, 88, 12, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ea580c',
  },
  badgeFireText: {
    color: '#fb923c',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  badgeDays: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#3b82f6',
  },
  badgeDaysText: {
    color: '#93c5fd',
    fontSize: 11,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 18,
    marginBottom: 14,
  },
  highlightsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  highlightPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  highlightPillIcon: {
    fontSize: 13,
    marginRight: 4,
  },
  highlightPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#f8fafc',
    flexShrink: 1,
  },
  tabsHeader: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
  },
  tabBtnActive: {
    backgroundColor: '#ea580c',
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  tabBtnTextActive: {
    color: '#ffffff',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionContainer: {
    gap: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  sectionSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: -8,
    marginBottom: 4,
  },
  comboCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    gap: 12,
  },
  comboHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  comboBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  comboTagBadge: {
    backgroundColor: '#ea580c',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  comboTagText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
  },
  comboTargetText: {
    color: '#64748b',
    fontSize: 11,
    fontWeight: '600',
  },
  comboTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  rewardBox: {
    backgroundColor: '#fff7ed',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fdba74',
    alignItems: 'center',
  },
  rewardBoxTitle: {
    fontSize: 9,
    fontWeight: '800',
    color: '#ea580c',
  },
  rewardBoxAmt: {
    fontSize: 14,
    fontWeight: '900',
    color: '#c2410c',
  },
  rewardHighlightBox: {
    backgroundColor: '#f0fdf4',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  rewardHighlightText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#15803d',
  },
  rewardExtraText: {
    fontSize: 11,
    color: '#16a34a',
    marginTop: 2,
    fontWeight: '600',
  },
  rolesBox: {
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 8,
  },
  rolesHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  roleItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  roleBullet: {
    fontSize: 11,
    color: '#16a34a',
    fontWeight: '900',
    marginRight: 6,
  },
  roleItemText: {
    fontSize: 12,
    color: '#334155',
    flex: 1,
    lineHeight: 16,
  },
  progressContainer: {
    marginTop: 4,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  progressValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0f172a',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#e2e8f0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#ea580c',
    borderRadius: 4,
  },
  shareBtn: {
    backgroundColor: '#16a34a',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 4,
  },
  shareBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  bankCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
  },
  bankCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bankLogo: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
  },
  bankName: {
    fontSize: 14,
    fontWeight: '800',
  },
  bankDriveTag: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  bankRewardRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 8,
    justifyContent: 'space-between',
  },
  bankRewardItem: {
    flex: 1,
  },
  bankRewardLabel: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  bankRewardVal: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  shareBtnSmall: {
    backgroundColor: '#2563eb',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  shareBtnSmallText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  kpiCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  kpiIcon: {
    fontSize: 24,
  },
  kpiTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  kpiSubtitle: {
    fontSize: 11,
    color: '#64748b',
  },
  kpiValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginVertical: 4,
  },
  kpiNumber: {
    fontSize: 26,
    fontWeight: '900',
    color: '#ea580c',
  },
  kpiTarget: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
  },
  kpiNote: {
    fontSize: 11,
    color: '#475569',
    marginTop: 4,
    lineHeight: 16,
  },
  infoBox: {
    backgroundColor: '#f0fdf4',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    gap: 4,
  },
  infoBoxTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
    marginBottom: 4,
  },
  infoBoxText: {
    fontSize: 11,
    color: '#15803d',
    lineHeight: 16,
  },
});
