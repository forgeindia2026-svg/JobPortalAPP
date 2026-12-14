import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { getApplicationDate, getApplicationClosedDate } from '../../constants/leaderboardHelper';

const CLOSED_LIST = ['selected', 'final selected', 'closed', 'joined', 'joined manipal', 'converted', 'hired'];

const isClosedApp = (app) => {
  const s = String(app?.status || '').toLowerCase().trim();
  if (['payment pending', 'unpaid', 'rejected', 'not interested', 'cancelled', 'enrollment'].includes(s)) {
    return false;
  }
  if (s.includes('l1') || s.includes('l2')) return false;
  return (
    CLOSED_LIST.includes(s) ||
    s.includes('select') ||
    s.includes('closed') ||
    s.includes('joined') ||
    s.includes('hired')
  );
};

const isDocSubmittedApp = (app) => {
  const s = String(app?.status || '').toLowerCase().trim();
  return (
    ['document submission', 'document submitted', 'documents submitted', 'documents submission', 'document verification'].includes(s) ||
    s.includes('document')
  );
};

const isEnrollmentApp = (app) => {
  const s = String(app?.status || '').toLowerCase().trim();
  return s === 'enrollment';
};

const normalizeBranch = (b) => {
  const s = String(b || '').toLowerCase().trim();
  if (!s) return '';
  if (s.includes('bengaluru') || s.includes('bangalore')) return 'bengaluru';
  if (s.includes('krishnagiri')) return 'krishnagiri';
  return s;
};

const formatBranchDisplay = (b) => {
  const norm = normalizeBranch(b);
  if (norm === 'bengaluru') return 'Bengaluru';
  if (norm === 'krishnagiri') return 'Krishnagiri';
  return b || 'Branch';
};

const pad2 = (n) => String(Number(n) || 0).padStart(2, '0');

const SLIDE_COLORS = ['#1e3a8a', '#0f766e', '#3730a3', '#047857'];

export default function HrProfileSpotlightCarousel({ hrs = [], allApplications = [], currentUser = null, showAllBranches = false, autoPlay = true }) {
  const [activeIndex, setActiveIndex] = useState(0);

  const { branchLabel, lastMonthName, curMonthName, branchHrSlides } = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    const lastMonthDate = new Date(curYear, curMonth - 1, 1);
    const lmMonth = lastMonthDate.getMonth();
    const lmYear = lastMonthDate.getFullYear();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const lmName = months[lmMonth];
    const cmName = months[curMonth];

    const myBranchNorm = normalizeBranch(currentUser?.branch);
    const cleanHrs = (hrs || []).filter(
      (h) => h && h.name !== '__FOLLOW_UP_HR_MARKER__' && !String(h.email || '').startsWith('fu_')
    );

    let branchHrs = showAllBranches
      ? cleanHrs
      : (myBranchNorm ? cleanHrs.filter((h) => normalizeBranch(h.branch) === myBranchNorm) : cleanHrs);

    const myId = String(currentUser?.id || currentUser?._id || '');
    const myCode = String(currentUser?.referralCode || '').toLowerCase().trim();
    if (!showAllBranches && currentUser) {
      const hasMe = branchHrs.some(
        (h) =>
          (myId && String(h.id || h._id) === myId) ||
          (myCode && String(h.referralCode || '').toLowerCase().trim() === myCode)
      );
      if (!hasMe) {
        branchHrs = [currentUser, ...branchHrs];
      }
    }

    const validApps = (allApplications || []).filter((a) => a && a.status !== 'Payment Pending');

    const slides = branchHrs.map((hr) => {
      const code = String(hr.referralCode || '').toLowerCase().trim();
      const isMe =
        (myId && String(hr.id || hr._id) === myId) ||
        (myCode && code === myCode);

      let lastMonthClosed = 0;
      let thisMonthClosed = 0;
      let docCount = 0;
      let enrollCount = 0;

      if (code) {
        validApps.forEach((app) => {
          if (String(app.referredBy || '').toLowerCase().trim() !== code) return;

          if (isClosedApp(app)) {
            const cd = getApplicationClosedDate(app) || getApplicationDate(app);
            if (cd) {
              if (cd.getMonth() === lmMonth && cd.getFullYear() === lmYear) lastMonthClosed += 1;
              if (cd.getMonth() === curMonth && cd.getFullYear() === curYear) thisMonthClosed += 1;
            }
          }

          if (isDocSubmittedApp(app)) {
            docCount += 1;
          } else if (isEnrollmentApp(app)) {
            enrollCount += 1;
          }
        });
      }

      return {
        id: hr.id || hr._id || code || hr.name,
        name: hr.name || 'HR',
        role: hr.role || 'hr',
        branch: formatBranchDisplay(hr.branch || currentUser?.branch),
        referralCode: hr.referralCode || '',
        profilePhoto: hr.profilePhoto || '',
        isMe,
        lastMonthClosed,
        thisMonthClosed,
        docCount,
        enrollCount,
        upcomingTotal: docCount + enrollCount,
        branchDisplay: formatBranchDisplay(hr.branch || hr.teamLeaderBranch),
      };
    });

    slides.sort((a, b) => {
      if (a.isMe && !b.isMe) return -1;
      if (!a.isMe && b.isMe) return 1;
      const scoreA = a.lastMonthClosed + a.thisMonthClosed + a.upcomingTotal;
      const scoreB = b.lastMonthClosed + b.thisMonthClosed + b.upcomingTotal;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.name.localeCompare(b.name);
    });

    return {
      branchLabel: formatBranchDisplay(currentUser?.branch),
      lastMonthName: lmName,
      curMonthName: cmName,
      branchHrSlides: slides,
    };
  }, [hrs, allApplications, currentUser, showAllBranches]);

  useEffect(() => {
    if (!autoPlay || branchHrSlides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % branchHrSlides.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [branchHrSlides.length, autoPlay]);

  useEffect(() => {
    if (activeIndex >= branchHrSlides.length) {
      setActiveIndex(0);
    }
  }, [branchHrSlides.length, activeIndex]);

  if (branchHrSlides.length === 0) return null;

  const slide = branchHrSlides[activeIndex] || branchHrSlides[0];
  const bg = slide.isMe ? '#1d4ed8' : SLIDE_COLORS[activeIndex % SLIDE_COLORS.length];
  const initials = (slide.name || 'HR')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  return (
    <View style={[styles.card, { backgroundColor: bg }]}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.badgeGroup}>
          <View style={styles.branchPill}>
            <Text style={styles.branchPillText}>
              📍 {showAllBranches ? (slide.branchDisplay || 'Branch') : branchLabel} ({activeIndex + 1}/{branchHrSlides.length})
            </Text>
          </View>
          {slide.isMe && (
            <View style={styles.youBadge}>
              <Text style={styles.youBadgeText}>⭐ YOUR PROFILE</Text>
            </View>
          )}
        </View>
        {branchHrSlides.length > 1 && (
          <View style={styles.arrowRow}>
            <TouchableOpacity
              style={styles.arrowBtn}
              onPress={() => setActiveIndex((prev) => (prev - 1 + branchHrSlides.length) % branchHrSlides.length)}
            >
              <Text style={styles.arrowText}>◀</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.arrowBtn}
              onPress={() => setActiveIndex((prev) => (prev + 1) % branchHrSlides.length)}
            >
              <Text style={styles.arrowText}>▶</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Profile Header */}
      <View style={styles.profileRow}>
        <View style={styles.avatarCircle}>
          {slide.profilePhoto ? (
            <Image source={{ uri: slide.profilePhoto }} style={styles.avatarImg} />
          ) : (
            <Text style={styles.avatarInitials}>{initials}</Text>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.hrName} numberOfLines={1}>{slide.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
            <View style={styles.roleTag}>
              <Text style={styles.roleTagText}>
                {slide.role === 'wfh_hr' ? '🏠 Work From HR' : '🏢 HR Executive'}
              </Text>
            </View>
            {!!slide.referralCode && (
              <View style={styles.codeTag}>
                <Text style={styles.codeTagText}>{slide.referralCode}</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* 3 Key Stats Row */}
      <View style={styles.statsRow}>
        <View style={[styles.statBox, { borderColor: 'rgba(250,204,21,0.55)' }]}>
          <Text style={[styles.statLabel, { color: '#fef08a' }]}>🏆 {lastMonthName}</Text>
          <Text style={styles.statValue}>{pad2(slide.lastMonthClosed)}</Text>
          <Text style={styles.statSub}>Last Month</Text>
        </View>

        <View style={[styles.statBox, { borderColor: 'rgba(110,231,183,0.55)' }]}>
          <Text style={[styles.statLabel, { color: '#a7f3d0' }]}>🔥 {curMonthName}</Text>
          <Text style={styles.statValue}>{pad2(slide.thisMonthClosed)}</Text>
          <Text style={styles.statSub}>This Month</Text>
        </View>

        <View style={[styles.statBox, { borderColor: 'rgba(56,189,248,0.6)' }]}>
          <Text style={[styles.statLabel, { color: '#bae6fd' }]}>⏳ Upcoming</Text>
          <Text style={styles.statValue}>{pad2(slide.upcomingTotal)}</Text>
          <Text style={styles.statSub}>D:{slide.docCount} • E:{slide.enrollCount}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    padding: 11,
    marginBottom: 12,
    elevation: 4,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 6,
  },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap', flex: 1 },
  branchPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  branchPillText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  youBadge: {
    backgroundColor: '#facc15',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 12,
  },
  youBadgeText: { color: '#0f172a', fontSize: 9.5, fontWeight: '900' },
  arrowRow: { flexDirection: 'row', gap: 5 },
  arrowBtn: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },

  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 9 },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#facc15',
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarInitials: { color: '#facc15', fontSize: 16, fontWeight: '900' },
  hrName: { color: '#ffffff', fontSize: 15.5, fontWeight: '900' },
  roleTag: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  roleTagText: { color: '#ffffff', fontSize: 10, fontWeight: '700' },
  codeTag: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  codeTagText: { color: '#e2e8f0', fontSize: 10, fontWeight: '700' },

  statsRow: { flexDirection: 'row', gap: 6 },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderRadius: 10,
    padding: 7,
    alignItems: 'center',
  },
  statLabel: { fontSize: 9.5, fontWeight: '800' },
  statValue: { color: '#ffffff', fontSize: 18, fontWeight: '900', marginTop: 1 },
  statSub: { color: 'rgba(255,255,255,0.82)', fontSize: 8.5, fontWeight: '600', marginTop: 1 },

  pillsRow: { flexDirection: 'row', gap: 5, marginTop: 9 },
  hrPillBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  hrPillBtnActive: { backgroundColor: '#facc15', borderColor: '#facc15' },
  hrPillText: { color: '#ffffff', fontSize: 10, fontWeight: '700' },
  hrPillTextActive: { color: '#0f172a', fontWeight: '900' },
});
