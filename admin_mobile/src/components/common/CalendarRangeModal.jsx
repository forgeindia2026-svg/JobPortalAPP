import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const getIstYMD = (offsetDays = 0) => {
  const d = new Date(Date.now() + 330 * 60 * 1000 + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
};

export const formatShortDate = (ymd) => {
  if (!ymd || typeof ymd !== 'string' || ymd.length < 10) return ymd || '';
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(d).padStart(2, '0')} ${shortMonths[m - 1] || m} ${y}`;
};

export default function CalendarRangeModal({
  visible = false,
  onClose,
  mode = 'single',
  selectedDate = '',
  rangeStart = '',
  rangeEnd = '',
  dateCounts = {},
  onMonthChange,
  onApply,
  title = '📅 Select Date / Range',
  subtitle = 'Filter reports by specific day or range',
  itemLabel = 'Report(s)',
  allowAll = false,
}) {
  const todayStr = getIstYMD(0);
  const [draftMode, setDraftMode] = useState('single'); // 'single' | 'range' | 'all'
  const [draftDate, setDraftDate] = useState(todayStr);
  const [draftStart, setDraftStart] = useState('');
  const [draftEnd, setDraftEnd] = useState('');
  const [calYear, setCalYear] = useState(Number(todayStr.slice(0, 4)));
  const [calMonth, setCalMonth] = useState(Number(todayStr.slice(5, 7)) - 1);

  useEffect(() => {
    if (!visible) return;
    const initMode = mode === 'range' ? 'range' : mode === 'all' && allowAll ? 'all' : 'single';
    const initDate = selectedDate || todayStr;
    setDraftMode(initMode);
    setDraftDate(initDate);
    setDraftStart(rangeStart || initDate);
    setDraftEnd(rangeEnd || initDate);
    const anchor = initMode === 'range' ? (rangeStart || initDate) : initDate;
    const y = Number(anchor.slice(0, 4)) || Number(todayStr.slice(0, 4));
    const m = (Number(anchor.slice(5, 7)) || Number(todayStr.slice(5, 7))) - 1;
    setCalYear(y);
    setCalMonth(m);
    if (onMonthChange) {
      onMonthChange(`${y}-${String(m + 1).padStart(2, '0')}`);
    }
  }, [visible]);

  const changeMonth = (delta) => {
    let ny = calYear;
    let nm = calMonth + delta;
    if (nm < 0) {
      nm = 11;
      ny -= 1;
    } else if (nm > 11) {
      nm = 0;
      ny += 1;
    }
    setCalYear(ny);
    setCalMonth(nm);
    if (onMonthChange) {
      onMonthChange(`${ny}-${String(nm + 1).padStart(2, '0')}`);
    }
  };

  const daysMatrix = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(calYear, calMonth, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    const ymPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
    const cells = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ empty: true, key: `e_${i}` });
    for (let d = 1; d <= totalDays; d++) {
      const ymd = `${ymPrefix}-${String(d).padStart(2, '0')}`;
      cells.push({ empty: false, day: d, ymd, count: Number(dateCounts?.[ymd] || 0) });
    }
    return cells;
  }, [calYear, calMonth, dateCounts]);

  const handleDayPress = (ymd) => {
    if (draftMode === 'range') {
      if (!draftStart || (draftStart && draftEnd)) {
        setDraftStart(ymd);
        setDraftEnd('');
      } else if (ymd < draftStart) {
        setDraftEnd(draftStart);
        setDraftStart(ymd);
      } else {
        setDraftEnd(ymd);
      }
    } else {
      setDraftMode('single');
      setDraftDate(ymd);
    }
  };

  const applyPreset = (preset) => {
    const today = getIstYMD(0);
    if (preset === 'today') {
      setDraftMode('single');
      setDraftDate(today);
      setCalYear(Number(today.slice(0, 4)));
      setCalMonth(Number(today.slice(5, 7)) - 1);
      onMonthChange?.(today.slice(0, 7));
    } else if (preset === 'yesterday') {
      const yest = getIstYMD(-1);
      setDraftMode('single');
      setDraftDate(yest);
      setCalYear(Number(yest.slice(0, 4)));
      setCalMonth(Number(yest.slice(5, 7)) - 1);
      onMonthChange?.(yest.slice(0, 7));
    } else if (preset === 'last7') {
      const s = getIstYMD(-6);
      setDraftMode('range');
      setDraftStart(s);
      setDraftEnd(today);
      setCalYear(Number(today.slice(0, 4)));
      setCalMonth(Number(today.slice(5, 7)) - 1);
      onMonthChange?.(today.slice(0, 7));
    } else if (preset === 'thisMonth') {
      const s = `${today.slice(0, 7)}-01`;
      setDraftMode('range');
      setDraftStart(s);
      setDraftEnd(today);
      setCalYear(Number(today.slice(0, 4)));
      setCalMonth(Number(today.slice(5, 7)) - 1);
      onMonthChange?.(today.slice(0, 7));
    } else if (preset === 'all' && allowAll) {
      setDraftMode('all');
    }
  };

  const matchedCount = useMemo(() => {
    if (!dateCounts) return 0;
    if (draftMode === 'all') {
      return Object.values(dateCounts).reduce((s, n) => s + Number(n || 0), 0);
    }
    if (draftMode === 'range') {
      const s = draftStart;
      const e = draftEnd || draftStart;
      if (!s) return 0;
      return Object.entries(dateCounts).reduce(
        (sum, [k, v]) => (k >= s && k <= e ? sum + Number(v || 0) : sum),
        0
      );
    }
    return Number(dateCounts[draftDate] || 0);
  }, [draftMode, draftDate, draftStart, draftEnd, dateCounts]);

  const summaryText = useMemo(() => {
    if (draftMode === 'all') return 'All Dates';
    if (draftMode === 'range') {
      if (draftStart && draftEnd) return `${formatShortDate(draftStart)} → ${formatShortDate(draftEnd)}`;
      if (draftStart) return `${formatShortDate(draftStart)} → Select end`;
      return 'No range selected';
    }
    if (!draftDate) return 'No date selected';
    return `${formatShortDate(draftDate)}${draftDate === todayStr ? ' (Today)' : ''}`;
  }, [draftMode, draftDate, draftStart, draftEnd, todayStr]);

  const handleApply = () => {
    if (draftMode === 'range') {
      const s = draftStart || draftDate || todayStr;
      const e = draftEnd || s;
      const start = s <= e ? s : e;
      const end = s <= e ? e : s;
      onApply?.({ mode: 'range', selectedDate: start, rangeStart: start, rangeEnd: end });
    } else if (draftMode === 'all' && allowAll) {
      onApply?.({ mode: 'all', selectedDate: '', rangeStart: '', rangeEnd: '' });
    } else {
      const d = draftDate || todayStr;
      onApply?.({ mode: 'single', selectedDate: d, rangeStart: d, rangeEnd: d });
    }
    onClose?.();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose}>
        <View style={styles.container} onStartShouldSetResponder={() => true}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Single Date / Date Range Toggle */}
          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.modeBtn, draftMode === 'single' && styles.modeBtnActive]}
              onPress={() => setDraftMode('single')}
            >
              <Text style={[styles.modeText, draftMode === 'single' && styles.modeTextActive]}>
                Single Date
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, draftMode === 'range' && styles.modeBtnActive]}
              onPress={() => {
                setDraftMode('range');
                if (!draftStart) setDraftStart(draftDate || todayStr);
                if (!draftEnd) setDraftEnd(draftDate || todayStr);
              }}
            >
              <Text style={[styles.modeText, draftMode === 'range' && styles.modeTextActive]}>
                Date Range
              </Text>
            </TouchableOpacity>
          </View>

          {/* Month Navigation */}
          <View style={styles.monthNavRow}>
            <TouchableOpacity style={styles.monthNavBtn} onPress={() => changeMonth(-1)}>
              <Text style={styles.monthNavArrow}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.monthNavTitle}>
              {MONTH_NAMES[calMonth]} {calYear}
            </Text>
            <TouchableOpacity style={styles.monthNavBtn} onPress={() => changeMonth(1)}>
              <Text style={styles.monthNavArrow}>›</Text>
            </TouchableOpacity>
          </View>

          {/* Weekdays */}
          <View style={styles.weekdaysRow}>
            {WEEKDAYS.map((wd) => (
              <Text key={wd} style={styles.weekdayText}>{wd}</Text>
            ))}
          </View>

          {/* Days Grid */}
          <View style={styles.daysGrid}>
            {daysMatrix.map((cell) => {
              if (cell.empty) return <View key={cell.key} style={styles.dayCellEmpty} />;
              const isToday = cell.ymd === todayStr;
              const isSelected =
                draftMode === 'single'
                  ? cell.ymd === draftDate
                  : draftMode === 'range' && (cell.ymd === draftStart || cell.ymd === draftEnd);
              const isInRange =
                draftMode === 'range' &&
                draftStart &&
                draftEnd &&
                cell.ymd > draftStart &&
                cell.ymd < draftEnd;

              return (
                <TouchableOpacity
                  key={cell.ymd}
                  onPress={() => handleDayPress(cell.ymd)}
                  style={[
                    styles.dayCell,
                    isToday && !isSelected && styles.dayCellToday,
                    isInRange && styles.dayCellInRange,
                    isSelected && styles.dayCellSelected,
                  ]}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[
                      styles.dayCellText,
                      isToday && !isSelected && styles.dayCellTextToday,
                      isInRange && styles.dayCellTextInRange,
                      isSelected && styles.dayCellTextSelected,
                    ]}
                  >
                    {cell.day}
                  </Text>
                  {cell.count > 0 && (
                    <View style={[styles.dayCountBadge, isSelected && styles.dayCountBadgeSelected]}>
                      <Text style={[styles.dayCountText, isSelected && styles.dayCountTextSelected]}>
                        {cell.count}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Presets */}
          <View style={styles.presetsRow}>
            <TouchableOpacity style={styles.presetChip} onPress={() => applyPreset('today')}>
              <Text style={styles.presetChipText}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.presetChip} onPress={() => applyPreset('yesterday')}>
              <Text style={styles.presetChipText}>Yesterday</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.presetChip} onPress={() => applyPreset('last7')}>
              <Text style={styles.presetChipText}>Last 7 Days</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.presetChip} onPress={() => applyPreset('thisMonth')}>
              <Text style={styles.presetChipText}>This Month</Text>
            </TouchableOpacity>
            {allowAll && (
              <TouchableOpacity style={styles.presetChip} onPress={() => applyPreset('all')}>
                <Text style={styles.presetChipText}>All Dates</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Footer */}
          <View style={styles.footer}>
            <View style={styles.summary}>
              <Text style={styles.summaryLabel} numberOfLines={1}>{summaryText}</Text>
              <Text style={styles.summaryCount}>{matchedCount} {itemLabel} found</Text>
            </View>
            <TouchableOpacity style={styles.applyBtn} onPress={handleApply}>
              <Text style={styles.applyBtnText}>Apply ({matchedCount})</Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  container: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    width: '100%',
    maxWidth: 380,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '700',
  },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 3,
    marginBottom: 14,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
  },
  modeBtnActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  modeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  modeTextActive: {
    color: '#0f172a',
    fontWeight: '700',
  },
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  monthNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthNavArrow: {
    fontSize: 18,
    color: '#334155',
    fontWeight: '700',
    marginTop: -2,
  },
  monthNavTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 6,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  weekdayText: {
    width: 36,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    marginBottom: 12,
  },
  dayCellEmpty: {
    width: '14.28%',
    height: 42,
  },
  dayCell: {
    width: '14.28%',
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    position: 'relative',
  },
  dayCellToday: {
    borderWidth: 1,
    borderColor: '#2563eb',
  },
  dayCellInRange: {
    backgroundColor: '#ede9fe',
    borderRadius: 0,
  },
  dayCellSelected: {
    backgroundColor: '#7c3aed',
    borderRadius: 8,
  },
  dayCellText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1e293b',
  },
  dayCellTextToday: {
    color: '#2563eb',
    fontWeight: '800',
  },
  dayCellTextInRange: {
    color: '#5b21b6',
    fontWeight: '700',
  },
  dayCellTextSelected: {
    color: '#ffffff',
    fontWeight: '800',
  },
  dayCountBadge: {
    position: 'absolute',
    bottom: 2,
    backgroundColor: '#dbeafe',
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 6,
    minWidth: 14,
    alignItems: 'center',
  },
  dayCountBadgeSelected: {
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  dayCountText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#1d4ed8',
  },
  dayCountTextSelected: {
    color: '#ffffff',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  presetChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 8,
  },
  summary: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  summaryCount: {
    fontSize: 11,
    color: '#10b981',
    fontWeight: '700',
    marginTop: 2,
  },
  applyBtn: {
    backgroundColor: '#7c3aed',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  applyBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
});
