import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import HrDailyReportScreen from '../Common/HrDailyReportScreen';
import AdminTlReportsScreen from './AdminTlReportsScreen';
import ItTeamAdminScreen from '../Common/ItTeamAdminScreen';
import AdminBranchReportsScreen from './AdminBranchReportsScreen';

const TABS = [
  { key: 'hr', label: '📊 HR Report' },
  { key: 'tl', label: '📋 TL Report' },
  { key: 'it', label: '💻 IT Report' },
  { key: 'bm', label: '🏢 Branch Manager Report' },
];

export default function AdminReportsHubScreen({ currentUser, initialTab = 'hr' }) {
  const [activeSubTab, setActiveSubTab] = useState(initialTab);

  useEffect(() => {
    if (initialTab) setActiveSubTab(initialTab);
  }, [initialTab]);

  return (
    <View style={styles.container}>
      <View style={styles.topTabBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.topTabRow}>
          {TABS.map((tab) => {
            const active = activeSubTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveSubTab(tab.key)}
                style={[styles.tabPill, active && styles.tabPillActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.body}>
        {activeSubTab === 'hr' && <HrDailyReportScreen currentUser={currentUser} userRole="admin" />}
        {activeSubTab === 'tl' && <AdminTlReportsScreen />}
        {activeSubTab === 'it' && <ItTeamAdminScreen currentUser={currentUser} userRole="admin" reportsOnly />}
        {activeSubTab === 'bm' && <AdminBranchReportsScreen />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  topTabBar: {
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  topTabRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  tabPillActive: {
    backgroundColor: '#f59e0b',
    borderColor: '#f59e0b',
  },
  tabText: { fontSize: 12.5, fontWeight: '700', color: '#cbd5e1' },
  tabTextActive: { color: '#0f172a', fontWeight: '900' },
  body: { flex: 1 },
});
