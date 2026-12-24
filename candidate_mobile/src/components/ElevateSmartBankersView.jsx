import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';

const MAROON = '#9B1B2E';
const DARK_CHARCOAL = '#22252A';

const FEATURE_CARDS = [
  {
    num: 1,
    icon: '👛',
    title: 'Invest In Your Future',
    line1: '₹1,80,000 + GST',
    line2: 'Program Fees (50% Refundable)',
    footer: 'Covers: Boarding, Lodging & Tuition Expenses',
  },
  {
    num: 2,
    icon: '📅',
    title: 'Immerse In The Journey',
    line1: '2 Months: Campus Training',
    line2: '1 Months: On-The-Job Training',
    footer: '(Any IDFC FIRST Bank branch/office across India)',
  },
  {
    num: 3,
    icon: '₹',
    title: 'Immediately Start Earning',
    line1: '₹6,000: Stipend During Classroom Training',
    line2: '',
    footer: 'Salary payable from Month 3 onwards during OJT',
  },
  {
    num: 4,
    icon: '🎓',
    title: 'Integrate Your Learnings',
    line1: 'Designation: Elite Banker - First Select (SMART Banker Dept.)',
    line2: 'Location : Mumbai & Hyderabad',
    footer: 'Total Fixed Pay: ₹5,00,000 P.A*\n(*Incentives & benefits extra)',
  },
];

const STEPS = [
  { label: 'Register\nOnline', bg: MAROON, flex: 1 },
  { label: 'Assessment', bg: DARK_CHARCOAL, flex: 1.12 },
  { label: 'Virtual\nInterview', bg: MAROON, flex: 1 },
  { label: 'Provisional\nOffer Letter', bg: DARK_CHARCOAL, flex: 1.18 },
  { label: 'Campus\nTraining', bg: MAROON, flex: 0.98 },
  { label: 'OJT\nTraining', bg: DARK_CHARCOAL, flex: 0.95 },
];

const ELIGIBILITY = [
  { badge: '👩🏻‍💼', label: 'Qualification:', value: 'Any Graduate (Full-Time)', bg: '#FEF3C7' },
  { badge: '👨🏻‍💻', label: 'Age Criteria:', value: '28 Years And Below', bg: '#E0F2FE' },
  { badge: '👩🏻', label: 'Min. 50%', value: 'Across 10th, 12th & UG', bg: '#DCFCE7' },
];

export default function ElevateSmartBankersView({ job }) {
  const photos = Array.isArray(job?.companyGallery)
    ? job.companyGallery.filter((p) => p && p.url)
    : [];

  const featurePairs = [
    [FEATURE_CARDS[0], FEATURE_CARDS[1]],
    [FEATURE_CARDS[2], FEATURE_CARDS[3]],
  ];

  return (
    <View style={styles.wrapper}>
      {/* SECTION 1: TOP 4-COLUMN SUMMARY STRIP (SINGLE HORIZONTAL ROW) */}
      <View style={styles.summaryBox}>
        {[
          { icon: '₹', label: 'Total Fixed Pay:', value: '₹5,00,000 P.A*', sub: '*Incentives extra' },
          { icon: '💼', label: 'Designation:', value: 'Elite Banker – First Select', sub: '' },
          { icon: '📅', label: 'Program Duration:', value: '3 Months', sub: '' },
          { icon: '📍', label: 'Role Locations:', value: 'Mumbai & Hyderabad', sub: '' },
        ].map((item, idx) => (
          <View key={item.label} style={[styles.summaryCol, idx < 3 && styles.summaryColBorder]}>
            <View style={styles.maroonCircle}>
              <Text style={styles.maroonCircleText}>{item.icon}</Text>
            </View>
            <Text style={styles.summaryLabel}>{item.label}</Text>
            <Text style={styles.summaryValue}>{item.value}</Text>
            {item.sub ? <Text style={styles.summarySub}>{item.sub}</Text> : null}
          </View>
        ))}
      </View>

      {/* SECTION 2: PROGRAM FEATURES (2x2 HORIZONTAL PAIRS) */}
      <Text style={styles.sectionHeading}>Program Features</Text>
      {featurePairs.map((pair, rIdx) => (
        <View key={rIdx} style={styles.featurePairRow}>
          {pair.map((card) => (
            <View key={card.num} style={styles.featureCard}>
              <View style={styles.featureSidebar}>
                <Text style={styles.featureSidebarIcon}>{card.icon}</Text>
              </View>
              <View style={styles.numBadge}>
                <Text style={styles.numBadgeText}>{card.num}</Text>
              </View>
              <View style={styles.featureBody}>
                <Text style={styles.featureTitle}>{card.title}</Text>
                <Text style={styles.featureTextBold}>{card.line1}</Text>
                {card.line2 ? <Text style={styles.featureText}>{card.line2}</Text> : null}
                <View style={styles.dashedLine} />
                <Text style={styles.featureFooter}>{card.footer}</Text>
              </View>
            </View>
          ))}
        </View>
      ))}

      {/* SECTION 3: REGISTRATION PROCESS (SINGLE HORIZONTAL ROW) */}
      <View style={styles.processBox}>
        <Text style={styles.sectionHeading}>Registration Process</Text>
        <View style={styles.stepsRow}>
          {STEPS.map((st, i) => (
            <View key={i} style={[styles.stepPill, { backgroundColor: st.bg, flex: st.flex || 1 }]}>
              <Text style={styles.stepPillText} numberOfLines={2} adjustsFontSizeToFit>
                {st.label}
              </Text>
            </View>
          ))}
          <View style={styles.finalPinCol}>
            <Text style={styles.finalPinText}>📍{'\n'}Join{'\n'}IDFC</Text>
          </View>
        </View>
      </View>

      {/* SECTION 4: ELIGIBILITY CRITERIA (3-COLUMN HORIZONTAL ROW) */}
      <Text style={styles.sectionHeading}>Eligibility Criteria</Text>
      <View style={styles.eligRow}>
        {ELIGIBILITY.map((item) => (
          <View key={item.label} style={styles.eligCard}>
            <View style={[styles.eligBadgeBox, { backgroundColor: item.bg }]}>
              <Text style={{ fontSize: 16 }}>{item.badge}</Text>
            </View>
            <View style={styles.eligBody}>
              <Text style={styles.eligLabel}>{item.label}</Text>
              <Text style={styles.eligVal}>{item.value}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* SECTION 5: ABOUT IDFC FIRST BANK + GALLERY */}
      {(job?.companyDescription || photos.length > 0) && (
        <View style={styles.aboutBox}>
          <Text style={[styles.sectionHeading, { textAlign: 'left', marginBottom: 6 }]}>
            About {job?.companyName || 'IDFC FIRST Bank'}
          </Text>
          {job?.companyDescription ? (
            <Text style={styles.aboutDesc}>{job.companyDescription}</Text>
          ) : null}
          {photos.length > 0 && (
            <View style={styles.galleryGrid}>
              {photos.map((photo, idx) => (
                <View key={idx} style={styles.galleryCard}>
                  <Image source={{ uri: photo.url }} style={styles.galleryImg} resizeMode="cover" />
                  {photo.caption ? <Text style={styles.galleryCap}>{photo.caption}</Text> : null}
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 10,
    paddingTop: 8,
    gap: 12,
  },
  summaryBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: MAROON,
    borderRadius: 10,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  summaryColBorder: {
    borderRightWidth: 1,
    borderRightColor: '#d4a3aa',
  },
  maroonCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: MAROON,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  maroonCircleText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  summaryLabel: {
    fontSize: 8.5,
    color: '#64748B',
    fontWeight: '600',
    textAlign: 'center',
  },
  summaryValue: {
    fontSize: 9.5,
    color: '#0F172A',
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 2,
  },
  summarySub: {
    fontSize: 7.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 1,
  },
  sectionHeading: {
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: MAROON,
    marginTop: 2,
    marginBottom: 2,
  },
  featurePairRow: {
    flexDirection: 'row',
    gap: 7,
  },
  featureCard: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.1,
    borderColor: MAROON,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
    minHeight: 132,
  },
  featureSidebar: {
    width: 26,
    backgroundColor: MAROON,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureSidebarIcon: {
    fontSize: 14,
    color: '#FFFFFF',
  },
  numBadge: {
    position: 'absolute',
    top: 0,
    right: 6,
    width: 18,
    height: 18,
    backgroundColor: MAROON,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  featureBody: {
    flex: 1,
    padding: 7,
    paddingRight: 10,
  },
  featureTitle: {
    color: MAROON,
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 4,
    paddingRight: 20,
  },
  featureTextBold: {
    color: '#0F172A',
    fontSize: 9.5,
    fontWeight: '700',
    lineHeight: 13,
  },
  featureText: {
    color: '#334155',
    fontSize: 9,
    marginTop: 2,
    lineHeight: 12.5,
  },
  dashedLine: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#94A3B8',
    marginVertical: 5,
  },
  featureFooter: {
    color: '#334155',
    fontSize: 8.5,
    lineHeight: 12,
  },
  processBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 6,
  },
  stepPill: {
    flex: 1,
    minHeight: 36,
    paddingVertical: 4,
    paddingHorizontal: 2,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepPillText: {
    color: '#FFFFFF',
    fontSize: 6.8,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 9,
  },
  finalPinCol: {
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finalPinText: {
    color: MAROON,
    fontSize: 7.5,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 9.5,
  },
  eligRow: {
    flexDirection: 'row',
    gap: 5,
  },
  eligCard: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.1,
    borderColor: MAROON,
    borderRadius: 5,
    overflow: 'hidden',
    alignItems: 'stretch',
  },
  eligBadgeBox: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eligBody: {
    flex: 1,
    padding: 4,
    justifyContent: 'center',
  },
  eligLabel: {
    color: MAROON,
    fontWeight: '700',
    fontSize: 8,
  },
  eligVal: {
    color: '#0F172A',
    fontWeight: '700',
    fontSize: 8.5,
    marginTop: 1,
    lineHeight: 11.5,
  },
  aboutBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
  },
  aboutDesc: {
    fontSize: 11.5,
    color: '#334155',
    lineHeight: 17,
    marginBottom: 10,
  },
  galleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  galleryCard: {
    width: '48%',
    marginBottom: 8,
  },
  galleryImg: {
    width: '100%',
    height: 90,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
  },
  galleryCap: {
    fontSize: 10,
    color: '#1E293B',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
});
