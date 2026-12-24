import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  RefreshControl,
  ActivityIndicator,
  Animated,
  Easing,
  BackHandler,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompanyCard } from '../../components/CompanyCard';
import { fetchCompanies, fetchJobs } from '../../services/jobService';

const getCompanyColor = (name) => {
  const lowerName = (name || '').toLowerCase();
  if (lowerName.includes('idfc')) return '#991B1B';
  if (lowerName.includes('bandhan')) return '#0284C7';
  if (lowerName.includes('hdfc')) return '#2563EB';
  if (lowerName.includes('aditya birla')) return '#B91C1C';
  if (lowerName.includes('kotak')) return '#003366';
  if (lowerName.includes('mahindra finance')) return '#E11D48';
  if (lowerName.includes('axis')) return '#831843';
  if (lowerName.includes('tata aig') || lowerName.includes('tata')) return '#1E3A8A';
  if (lowerName.includes('icici')) return '#EA580C';
  if (lowerName.includes('yes bank')) return '#0284C7';
  return '#475569';
};

const companyPriorityMap = {
  'YES Bank': 0,
  'IDFC First Bank': 1,
  'Bandhan Bank': 2,
  'HDFC Life': 3,
  'Aditya Birla Capital': 4,
  'Kotak Mahindra Bank': 5,
  'Mahindra Finance': 6,
  'Axis Bank': 7,
  'TATA AIG': 8,
};

const getJobsForCompany = (comp, allJobs) => {
  const cName = (comp.name || '').toLowerCase();
  const firstWord = cName.split(' ')[0];
  return allJobs.filter(j => {
    const s = String(j.status || 'Active').toLowerCase().trim();
    if (['draft', 'closed'].includes(s)) return false;
    if (j.companyId === comp.id) return true;
    const jComp = (j.companyName || '').toLowerCase();
    if (cName.includes('mahindra finance') && jComp.includes('mahindra finance')) return true;
    if (cName.includes('aditya') && jComp.includes('aditya')) return true;
    if (cName.includes('kotak') && jComp.includes('kotak')) return true;
    if (cName.includes('idfc') && jComp.includes('idfc')) return true;
    if (cName.includes('axis') && jComp.includes('axis')) return true;
    if (cName.includes('bandhan') && jComp.includes('bandhan')) return true;
    if (cName.includes('yes') && jComp.includes('yes')) return true;
    if (cName.includes('hdfc') && jComp.includes('hdfc')) return true;
    if (cName.includes('tata') && jComp.includes('tata')) return true;
    return jComp === cName || (firstWord && jComp.includes(firstWord));
  });
};

const RollingMarquee = ({ items, renderItem, speed = 40 }) => {
  const [contentWidth, setContentWidth] = useState(0);
  const scrollX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (contentWidth <= 0) return;
    scrollX.setValue(0);
    const duration = (contentWidth * 1000) / speed;
    const anim = Animated.loop(
      Animated.timing(scrollX, {
        toValue: -contentWidth,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    anim.start();
    return () => anim.stop();
  }, [contentWidth, speed]);

  return (
    <View style={styles.marqueeContainer}>
      <Animated.View
        style={[
          styles.marqueeTrack,
          {
            transform: [{ translateX: scrollX }],
          },
        ]}
      >
        <View
          style={styles.marqueeRow}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            if (w > 0 && Math.abs(w - contentWidth) > 1) {
              setContentWidth(w);
            }
          }}
        >
          {items.map((item, idx) => renderItem(item, idx, 'a'))}
        </View>
        <View style={styles.marqueeRow}>
          {items.map((item, idx) => renderItem(item, idx, 'b'))}
        </View>
      </Animated.View>
    </View>
  );
};

export const HomeScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [selectedBankPill, setSelectedBankPill] = useState('');
  const [companies, setCompanies] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  // Active section: null (6-KPI landing grid), 'banking', or 'mnc_it'
  const [activeSection, setActiveSection] = useState(null);

  // Hardware back button support for Android
  useEffect(() => {
    const onBackPress = () => {
      if (activeSection !== null) {
        setActiveSection(null);
        return true;
      }
      return false;
    };
    const backSub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => backSub.remove();
  }, [activeSection]);

  const loadData = async () => {
    try {
      const [comps, jbs] = await Promise.all([fetchCompanies(), fetchJobs()]);

      const bankingComps = comps.filter(c =>
        c.categoryId === 'cat_banking' ||
        (c.name || '').toLowerCase().includes('bank') ||
        (c.name || '').toLowerCase().includes('finance') ||
        (c.name || '').toLowerCase().includes('capital') ||
        (c.name || '').toLowerCase().includes('tata') ||
        (c.name || '').toLowerCase().includes('hdfc')
      );

      const mappedComps = bankingComps.map(c => {
        const compJobs = getJobsForCompany(c, jbs);
        return {
          ...c,
          openPositionsCount: compJobs.length,
          bgColor: getCompanyColor(c.name),
        };
      }).sort((a, b) => {
        const orderA = a.displayOrder !== undefined && a.displayOrder !== null && a.displayOrder !== ''
          ? Number(a.displayOrder)
          : (companyPriorityMap[a.name] !== undefined ? companyPriorityMap[a.name] : 99);
        const orderB = b.displayOrder !== undefined && b.displayOrder !== null && b.displayOrder !== ''
          ? Number(b.displayOrder)
          : (companyPriorityMap[b.name] !== undefined ? companyPriorityMap[b.name] : 99);
        if (orderA !== orderB) return orderA - orderB;
        return (a.name || '').localeCompare(b.name || '');
      });

      const activeJbs = (jbs || []).filter(j => !['draft', 'closed'].includes(String(j.status || 'Active').toLowerCase().trim()));
      setCompanies(mappedComps);
      setJobs(activeJbs);
    } catch (err) {
      console.error('Error loading home screen data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const activeDrives = [
    { name: 'IDFC First Bank', count: '🔥 2 Openings' },
    { name: 'Bandhan Bank', count: '⚡ Urgent Hiring' },
    { name: 'Aditya Birla Capital', count: '✨ 3 Openings' },
    { name: 'Kotak Mahindra Bank', count: '🎯 Direct Placement' },
    { name: 'Axis Bank', count: '💼 Active Drive' },
  ];

  return (
    <View style={styles.screenContainer}>
      <StatusBar barStyle="light-content" backgroundColor="#0A1128" translucent />

      {/* Top Portal Header Bar */}
      <View
        style={[
          styles.topHeaderBar,
          { paddingTop: Math.max(insets.top, StatusBar.currentHeight || 0, 36) + 8 },
        ]}
      >
        <View style={styles.logoContainer}>
          <View style={styles.logoCircle}>
            <Image
              source={require('../../assets/images/logo.jpg')}
              style={styles.logoImage}
              resizeMode="cover"
            />
          </View>
          <View>
            <View style={styles.titleRow}>
              <Text style={styles.brandTitleFIC}>FIC </Text>
              <Text style={styles.brandTitleRecruit}>RecruitPro</Text>
            </View>
            <Text style={styles.brandSubtitle}>Candidate Portal</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.checkStatusHeaderBtn}
          onPress={() => navigation.navigate('CandidateDashboard')}
          activeOpacity={0.85}
        >
          <Text style={styles.checkStatusHeaderBtnText}>📋 Check Status</Text>
        </TouchableOpacity>
      </View>

      {/* Main Content Scroll Area */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.mainContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0284C7']} />
        }
      >
        {/* White Space Line Divider */}
        <View style={styles.whiteDividerSpace} />

        {/* =========================================================================
            STATE 1: 6-KPI CARD LANDING PAGE (2-COLUMN GRID)
            ========================================================================= */}
        {activeSection === null && (
          <View style={styles.landingContainer}>
            {/* Landing Section Header */}
            <View style={styles.landingHeader}>
              <Text style={styles.landingTitle}>Explore Career Opportunities</Text>
              <Text style={styles.landingSubtitle}>
                Select a program or job domain below to explore openings
              </Text>
            </View>

            {/* 2-COLUMN GRID OF 5 KPI CARDS (Custom Order & Distinct Colors) */}
            <View style={styles.kpiGridContainer}>
              
              {/* CARD 1: Banking Jobs (Emerald Green) */}
              <TouchableOpacity
                style={[styles.kpiGridCard, { backgroundColor: '#059669', borderColor: '#10b981' }]}
                onPress={() => setActiveSection('banking')}
                activeOpacity={0.88}
              >
                <View style={styles.kpiCardTopRow}>
                  <View style={styles.kpiIconCircleWhite}>
                    <Text style={{ fontSize: 20 }}>🏦</Text>
                  </View>
                </View>
                <Text style={styles.kpiCardTitle} numberOfLines={2}>
                  Banking Jobs
                </Text>
                <View style={styles.kpiCardBottomRow}>
                  <Text style={styles.kpiCardBottomAction}>View Jobs</Text>
                  <Text style={styles.kpiCardArrow}>➔</Text>
                </View>
              </TouchableOpacity>

              {/* CARD 2: FIC Banking Training 100% placement or Refund (Axis Bank Burgundy / Deep Maroon) */}
              <TouchableOpacity
                style={[styles.kpiGridCard, { backgroundColor: '#831843', borderColor: '#97144d' }]}
                onPress={() => navigation.navigate('FicTrainingDetails')}
                activeOpacity={0.88}
              >
                <View style={styles.kpiCardTopRow}>
                  <View style={styles.kpiIconCircleWhite}>
                    <Image
                      source={require('../../assets/images/logo.jpg')}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  </View>
                </View>
                <Text style={styles.kpiCardTitle} numberOfLines={2}>
                  FIC Banking Training 100% placement or Refund
                </Text>
                <View style={styles.kpiCardBottomRow}>
                  <Text style={styles.kpiCardBottomAction}>View Details</Text>
                  <Text style={styles.kpiCardArrow}>➔</Text>
                </View>
              </TouchableOpacity>

              {/* CARD 3: FIC Free IT Internship (Royal Electric Blue) */}
              <TouchableOpacity
                style={[styles.kpiGridCard, { backgroundColor: '#2563eb', borderColor: '#3b82f6' }]}
                onPress={() => navigation.navigate('ItTraining', { category: 'Internship' })}
                activeOpacity={0.88}
              >
                <View style={styles.kpiCardTopRow}>
                  <View style={styles.kpiIconCircleWhite}>
                    <Image
                      source={require('../../assets/images/logo.jpg')}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  </View>
                </View>
                <Text style={styles.kpiCardTitle} numberOfLines={2}>
                  FIC Free IT Internship
                </Text>
                <View style={styles.kpiCardBottomRow}>
                  <Text style={styles.kpiCardBottomAction}>Internships</Text>
                  <Text style={styles.kpiCardArrow}>➔</Text>
                </View>
              </TouchableOpacity>

              {/* CARD 4: FIC IT Training & 100% placement (Vibrant Sunset Amber / Warm Orange) */}
              <TouchableOpacity
                style={[styles.kpiGridCard, { backgroundColor: '#ea580c', borderColor: '#f97316' }]}
                onPress={() => navigation.navigate('ItTraining', { category: 'Placement' })}
                activeOpacity={0.88}
              >
                <View style={styles.kpiCardTopRow}>
                  <View style={styles.kpiIconCircleWhite}>
                    <Image
                      source={require('../../assets/images/logo.jpg')}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  </View>
                </View>
                <Text style={styles.kpiCardTitle} numberOfLines={2}>
                  FIC IT Training & 100% placement
                </Text>
                <View style={styles.kpiCardBottomRow}>
                  <Text style={styles.kpiCardBottomAction}>Selection</Text>
                  <Text style={styles.kpiCardArrow}>➔</Text>
                </View>
              </TouchableOpacity>

              {/* CARD 5: FIC IT Training Courses (Ruby Crimson / Rose) */}
              <TouchableOpacity
                style={[styles.kpiGridCard, { backgroundColor: '#be123c', borderColor: '#f43f5e' }]}
                onPress={() => navigation.navigate('ItTraining', { category: 'Course' })}
                activeOpacity={0.88}
              >
                <View style={styles.kpiCardTopRow}>
                  <View style={styles.kpiIconCircleWhite}>
                    <Image
                      source={require('../../assets/images/logo.jpg')}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  </View>
                </View>
                <Text style={styles.kpiCardTitle} numberOfLines={2}>
                  FIC IT Training Courses
                </Text>
                <View style={styles.kpiCardBottomRow}>
                  <Text style={styles.kpiCardBottomAction}>Courses</Text>
                  <Text style={styles.kpiCardArrow}>➔</Text>
                </View>
              </TouchableOpacity>

            </View>
          </View>
        )}

        {/* =========================================================================
            STATE 2: BANKING COMPANIES VIEW (WHEN USER CLICKS CARD 1)
            ========================================================================= */}
        {activeSection === 'banking' && (
          <View>
            {/* Prominent Back to Categories Button */}
            <View style={styles.backButtonContainer}>
              <TouchableOpacity
                style={styles.backToLandingBtn}
                onPress={() => setActiveSection(null)}
                activeOpacity={0.8}
              >
                <Text style={styles.backToLandingBtnText}>← Back to Categories</Text>
              </TouchableOpacity>
            </View>

            {/* Active Drives Horizontal Auto-Scrolling Bar */}
            <View style={styles.activeDriveBar}>
              <RollingMarquee
                items={activeDrives}
                speed={40}
                renderItem={(drive, idx, prefix) => {
                  const isSelected = selectedBankPill === drive.name;
                  return (
                    <TouchableOpacity
                      key={`${prefix}-${drive.name}-${idx}`}
                      style={[
                        styles.drivePill,
                        isSelected && styles.drivePillSelected,
                      ]}
                      onPress={() => {
                        setSelectedBankPill(drive.name);
                        navigation.navigate('Jobs', { companyName: drive.name });
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.bankIcon}>🏦</Text>
                      <Text
                        style={[
                          styles.drivePillText,
                          isSelected && styles.drivePillTextSelected,
                        ]}
                      >
                        {drive.name}
                      </Text>
                      <View style={styles.activeBadge}>
                        <Text style={styles.activeBadgeText}>{drive.count}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                }}
              />
            </View>

            {/* Page Title & Subtitle */}
            <View style={styles.pageHeader}>
              <Text style={styles.mainHeading}>Banking & Financial Services</Text>
              <Text style={styles.mainHeading}>Companies</Text>
              <Text style={styles.subHeading}>
                Select a bank or hiring company below to view active job roles
              </Text>
            </View>

            {/* Company Cards List */}
            {loading ? (
              <View style={{ padding: 30, alignItems: 'center' }}>
                <ActivityIndicator size="large" color="#0284C7" />
              </View>
            ) : (
              companies.map((company) => (
                <CompanyCard
                  key={company.id}
                  company={company}
                  onPress={() => {
                    navigation.navigate('Jobs', { companyId: company.id, companyName: company.name });
                  }}
                />
              ))
            )}
          </View>
        )}

        {/* =========================================================================
            STATE 3: MNC IT JOBS EMPTY STATE (WHEN USER CLICKS CARD 4)
            ========================================================================= */}
        {activeSection === 'mnc_it' && (
          <View style={styles.mncSectionContainer}>
            {/* Prominent Back to Categories Button */}
            <View style={styles.backButtonContainer}>
              <TouchableOpacity
                style={styles.backToLandingBtn}
                onPress={() => setActiveSection(null)}
                activeOpacity={0.8}
              >
                <Text style={styles.backToLandingBtnText}>← Back to Categories</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.mncEmptyCard}>
              <View style={styles.mncIconCircle}>
                <Text style={{ fontSize: 36 }}>🌐</Text>
              </View>
              <Text style={styles.mncEmptyTitle}>MNC IT Openings Updating Soon</Text>
              <Text style={styles.mncEmptyDesc}>
                We are currently onboarding top Tier-1 & Tier-2 IT enterprises. Direct MNC openings will be listed here shortly!
              </Text>
              <TouchableOpacity
                style={styles.mncReturnBtn}
                onPress={() => setActiveSection(null)}
                activeOpacity={0.85}
              >
                <Text style={styles.mncReturnBtnText}>← Return to All Categories</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#FAF7F2',
  },
  topHeaderBar: {
    backgroundColor: '#0A1128',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checkStatusHeaderBtn: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    elevation: 2,
  },
  checkStatusHeaderBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandTitleFIC: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  brandTitleRecruit: {
    fontSize: 17,
    fontWeight: '800',
    color: '#F59E0B',
  },
  brandSubtitle: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.7)',
    fontWeight: '500',
    marginTop: 1,
  },
  whiteDividerSpace: {
    height: 8,
    backgroundColor: '#FFFFFF',
  },
  mainContent: {
    paddingBottom: 40,
  },

  /* Back to Categories Button */
  backButtonContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
  },
  backToLandingBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  backToLandingBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },

  /* Landing 2-Column Grid Layout */
  landingContainer: {
    paddingHorizontal: 14,
    paddingTop: 18,
  },
  landingHeader: {
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  landingTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    lineHeight: 28,
  },
  landingSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 18,
  },
  kpiGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  kpiGridCard: {
    width: '48.5%',
    borderRadius: 18,
    padding: 13,
    marginBottom: 13,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
    minHeight: 145,
    justifyContent: 'space-between',
  },
  kpiCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  kpiIconCircleWhite: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  kpiCardTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 18,
    minHeight: 36,
  },
  kpiPillBadge: {
    alignSelf: 'flex-start',
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginTop: 4,
    marginBottom: 4,
  },
  kpiPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  kpiCardSnippet: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 15,
    marginBottom: 6,
  },
  kpiCardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
    marginTop: 8,
  },
  kpiCardBottomAction: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  kpiCardArrow: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '900',
  },

  /* MNC IT Empty State */
  mncSectionContainer: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  mncEmptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 26,
    marginTop: 18,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  mncIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  mncEmptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E1B4B',
    textAlign: 'center',
    marginBottom: 8,
  },
  mncEmptyDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  mncReturnBtn: {
    backgroundColor: '#4338CA',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 20,
  },
  mncReturnBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Banking Section Styles */
  marqueeContainer: {
    overflow: 'hidden',
    width: '100%',
  },
  marqueeTrack: {
    flexDirection: 'row',
  },
  marqueeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activeDriveBar: {
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    marginTop: 10,
    overflow: 'hidden',
  },
  drivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginRight: 10,
  },
  drivePillSelected: {
    backgroundColor: 'rgba(236, 72, 153, 0.2)',
    borderColor: '#EC4899',
  },
  bankIcon: {
    fontSize: 12,
    marginRight: 6,
  },
  drivePillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  drivePillTextSelected: {
    color: '#F472B6',
  },
  activeBadge: {
    backgroundColor: '#831843',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginLeft: 8,
  },
  activeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F472B6',
  },
  pageHeader: {
    paddingHorizontal: 20,
    marginTop: 22,
    marginBottom: 16,
  },
  mainHeading: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 28,
  },
  subHeading: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 6,
    lineHeight: 20,
  },
});
