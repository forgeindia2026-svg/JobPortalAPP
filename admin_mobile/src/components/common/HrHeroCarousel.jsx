import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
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

const pad2 = (n) => String(Number(n) || 0).padStart(2, '0');

export default function HrHeroCarousel({ hrs = [], allApplications = [], autoPlay = true }) {
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % 4);
    }, 3500);
    return () => clearInterval(timer);
  }, [autoPlay]);

  const cleanHrs = useMemo(() => {
    return (hrs || []).filter(
      (h) => h && h.name !== '__FOLLOW_UP_HR_MARKER__' && !String(h.email || '').startsWith('fu_')
    );
  }, [hrs]);

  const validApps = useMemo(() => {
    return (allApplications || []).filter((a) => a && a.status !== 'Payment Pending');
  }, [allApplications]);

  const slides = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();

    const lastMonthDate = new Date(curYear, curMonth - 1, 1);
    const lmMonth = lastMonthDate.getMonth();
    const lmYear = lastMonthDate.getFullYear();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const lmName = months[lmMonth];
    const curMonthName = months[curMonth];

    const todayStart = new Date(curYear, curMonth, now.getDate(), 0, 0, 0, 0).getTime();
    const todayEnd = new Date(curYear, curMonth, now.getDate(), 23, 59, 59, 999).getTime();

    const codeToHr = {};
    cleanHrs.forEach((h) => {
      const code = String(h.referralCode || '').toLowerCase().trim();
      if (code) codeToHr[code] = h;
    });

    const hrStats = {};
    cleanHrs.forEach((h) => {
      const key = String(h.id || h._id || h.referralCode || h.name);
      hrStats[key] = {
        key,
        name: (h.name || 'HR').trim(),
        lastMonthClosed: 0,
        thisMonthClosed: 0,
        docCount: 0,
        enrollCount: 0,
        upcomingTotal: 0,
        todayApplied: 0,
      };
    });

    const findHrKey = (app) => {
      const code = String(app.referredBy || '').toLowerCase().trim();
      const matched = code ? codeToHr[code] : null;
      if (!matched) return null;
      return String(matched.id || matched._id || matched.referralCode || matched.name);
    };

    validApps.forEach((app) => {
      const key = findHrKey(app);
      if (!key || !hrStats[key]) return;

      if (isClosedApp(app)) {
        const cd = getApplicationClosedDate(app) || getApplicationDate(app);
        if (cd) {
          if (cd.getMonth() === lmMonth && cd.getFullYear() === lmYear) {
            hrStats[key].lastMonthClosed += 1;
          }
          if (cd.getMonth() === curMonth && cd.getFullYear() === curYear) {
            hrStats[key].thisMonthClosed += 1;
          }
        }
      }

      if (isDocSubmittedApp(app)) {
        hrStats[key].docCount += 1;
        hrStats[key].upcomingTotal += 1;
      } else if (isEnrollmentApp(app)) {
        hrStats[key].enrollCount += 1;
        hrStats[key].upcomingTotal += 1;
      }

      const ad = getApplicationDate(app);
      if (ad) {
        const t = ad.getTime();
        if (t >= todayStart && t <= todayEnd) {
          hrStats[key].todayApplied += 1;
        }
      }
    });

    const list = Object.values(hrStats);
    const lastMonthSorted = [...list].sort((a, b) => b.lastMonthClosed - a.lastMonthClosed || a.name.localeCompare(b.name));
    const upcomingSorted = [...list].sort((a, b) => b.upcomingTotal - a.upcomingTotal || a.name.localeCompare(b.name));
    const thisMonthSorted = [...list].sort((a, b) => b.thisMonthClosed - a.thisMonthClosed || a.name.localeCompare(b.name));
    const todaySorted = [...list].sort((a, b) => b.todayApplied - a.todayApplied || a.name.localeCompare(b.name));

    const totalLastMonth = lastMonthSorted.reduce((s, x) => s + x.lastMonthClosed, 0);
    const totalUpcoming = upcomingSorted.reduce((s, x) => s + x.upcomingTotal, 0);
    const totalThisMonth = thisMonthSorted.reduce((s, x) => s + x.thisMonthClosed, 0);
    const totalToday = todaySorted.reduce((s, x) => s + x.todayApplied, 0);

    return [
      {
        id: 'last_month',
        shortLabel: '🏆 Last Month',
        title: `🏆 Last Month Close (${lmName})`,
        subtitle: `Total Closed: ${totalLastMonth} • All HR Closers`,
        bg: '#1e3a8a',
        accent: '#facc15',
        items: lastMonthSorted.map((x) => ({
          name: x.name,
          badge: pad2(x.lastMonthClosed),
          highlight: x.lastMonthClosed > 0,
          sub: null,
        })),
      },
      {
        id: 'upcoming_closure',
        shortLabel: '⏳ Upcoming',
        title: '⏳ Upcoming Closures',
        subtitle: `Pipeline: ${totalUpcoming} • Doc Submitted + Enrollment`,
        bg: '#0f766e',
        accent: '#fde047',
        items: upcomingSorted.map((x) => ({
          name: x.name,
          badge: pad2(x.upcomingTotal),
          highlight: x.upcomingTotal > 0,
          sub: x.upcomingTotal > 0 ? `Doc: ${x.docCount} • Enroll: ${x.enrollCount}` : null,
        })),
      },
      {
        id: 'this_month',
        shortLabel: '🔥 This Month',
        title: `🔥 This Month Closers (${curMonthName})`,
        subtitle: `Closed This Month: ${totalThisMonth} • Live Scoreboard`,
        bg: '#047857',
        accent: '#fde047',
        items: thisMonthSorted.map((x) => ({
          name: x.name,
          badge: pad2(x.thisMonthClosed),
          highlight: x.thisMonthClosed > 0,
          sub: null,
        })),
      },
      {
        id: 'today_applied',
        shortLabel: '🚀 Today',
        title: "🚀 Today's Applied Scoreboard",
        subtitle: `Today Applications: ${totalToday} • Live Activity`,
        bg: '#c2410c',
        accent: '#fef08a',
        items: todaySorted.map((x) => ({
          name: x.name,
          badge: pad2(x.todayApplied),
          highlight: x.todayApplied > 0,
          sub: null,
        })),
      },
    ];
  }, [cleanHrs, validApps]);

  const current = slides[activeSlide] || slides[0];

  return (
    <View style={[styles.card, { backgroundColor: current.bg }]}>
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{current.title}</Text>
          <Text style={styles.subtitle}>{current.subtitle}</Text>
        </View>
        <View style={styles.arrowRow}>
          <TouchableOpacity
            style={styles.arrowBtn}
            onPress={() => setActiveSlide((prev) => (prev - 1 + 4) % 4)}
          >
            <Text style={styles.arrowText}>◀</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.arrowBtn}
            onPress={() => setActiveSlide((prev) => (prev + 1) % 4)}
          >
            <Text style={styles.arrowText}>▶</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* HR Pills Grid (all HRs visible cleanly) */}
      <View style={styles.gridWrap}>
        {current.items.length === 0 ? (
          <Text style={styles.emptyText}>Loading HR stats...</Text>
        ) : (
          current.items.map((item, idx) => (
            <View
              key={idx}
              style={[
                styles.hrPill,
                {
                  backgroundColor: item.highlight ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.09)',
                  borderColor: item.highlight ? current.accent : 'rgba(255,255,255,0.16)',
                },
              ]}
            >
              <View style={styles.hrPillTop}>
                <Text style={styles.hrName} numberOfLines={1}>
                  {item.name}
                </Text>
                <View
                  style={[
                    styles.badgeBox,
                    { backgroundColor: item.highlight ? current.accent : 'rgba(255,255,255,0.16)' },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      { color: item.highlight ? '#0f172a' : '#e2e8f0' },
                    ]}
                  >
                    {item.badge}
                  </Text>
                </View>
              </View>
              {!!item.sub && <Text style={styles.subMeta}>{item.sub}</Text>}
            </View>
          ))
        )}
      </View>

      {/* Bottom Slide Switcher Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dotsRow}>
        {slides.map((s, idx) => {
          const active = activeSlide === idx;
          return (
            <TouchableOpacity
              key={s.id}
              style={[styles.slideTab, active && styles.slideTabActive]}
              onPress={() => setActiveSlide(idx)}
            >
              <Text style={[styles.slideTabText, active && styles.slideTabTextActive]}>
                {s.shortLabel}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    elevation: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  title: { color: '#ffffff', fontSize: 15.5, fontWeight: '800' },
  subtitle: { color: 'rgba(255,255,255,0.85)', fontSize: 11.5, marginTop: 2 },
  arrowRow: { flexDirection: 'row', gap: 6 },
  arrowBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },

  gridScroll: { maxHeight: 175 },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emptyText: { color: 'rgba(255,255,255,0.8)', fontSize: 12, padding: 10 },
  hrPill: {
    width: '48%',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  hrPillTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  hrName: { color: '#ffffff', fontSize: 12, fontWeight: '700', flex: 1 },
  badgeBox: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: { fontSize: 11.5, fontWeight: '900' },
  subMeta: { color: 'rgba(255,255,255,0.88)', fontSize: 9.5, fontWeight: '600', marginTop: 3 },

  dotsRow: { flexDirection: 'row', gap: 6, marginTop: 12 },
  slideTab: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  slideTabActive: { backgroundColor: '#ffffff', borderColor: '#ffffff' },
  slideTabText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  slideTabTextActive: { color: '#0f172a' },
});
