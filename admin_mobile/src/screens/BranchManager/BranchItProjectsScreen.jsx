import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  Image,
  Linking,
  Modal,
  Alert,
} from 'react-native';
import apiClient from '../../services/api';

export default function BranchItProjectsScreen({ currentUser, branchFilter = null, branchManagerId = null }) {
  const isBranchManager = currentUser?.role === 'branch_manager';
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'superadmin';

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewProofModal, setViewProofModal] = useState(null);

  // View modes: 'projects' (Grouped by Project) | 'employees' (Grouped by IT Employee) | 'list' (Individual Rows)
  const [viewMode, setViewMode] = useState('projects');
  const [expandedProjectId, setExpandedProjectId] = useState(null);
  const [expandedMemberName, setExpandedMemberName] = useState(null);

  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      let query = '';
      if (branchManagerId) {
        query = '?branchManagerId=' + branchManagerId;
      } else if (branchFilter) {
        query = '?branch=' + encodeURIComponent(branchFilter);
      } else if (isBranchManager && currentUser?.id) {
        query = '?branchManagerId=' + currentUser.id;
      } else if (currentUser?.role === 'admin' || currentUser?.role === 'superadmin') {
        query = '';
      } else if (currentUser?.branch) {
        query = '?branch=' + encodeURIComponent(currentUser.branch);
      }
      const res = await apiClient.get(`/api/branch-it-projects${query}`);
      if (res.data) {
        setProjects(Array.isArray(res.data) ? res.data : []);
      }
    } catch (err) {
      console.error('Error fetching IT projects:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentUser, isBranchManager, branchFilter, branchManagerId]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchProjects();
  };

  const getDeadlineStatus = (deadline, status) => {
    if (status === 'Completed') {
      return {
        label: 'Delivered',
        color: '#16a34a',
        bg: '#dcfce7',
        border: '#86efac',
        text: '✓ Completed',
      };
    }
    if (!deadline) {
      return {
        label: 'No Deadline',
        color: '#64748b',
        bg: '#f1f5f9',
        border: '#cbd5e1',
        text: '⏳ Ongoing',
      };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const parts = deadline.split('-');
    const target = new Date(parts[0], parts[1] - 1, parts[2]);
    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays > 5) {
      return {
        label: `${diffDays}d left`,
        color: '#2563eb',
        bg: '#eff6ff',
        border: '#bfdbfe',
        text: `⏳ ${diffDays} days left`,
      };
    } else if (diffDays >= 2) {
      return {
        label: `${diffDays}d left`,
        color: '#b45309',
        bg: '#fffbeb',
        border: '#fde68a',
        text: `🟡 ${diffDays} days left`,
      };
    } else if (diffDays === 1) {
      return {
        label: 'Due Tomorrow',
        color: '#c2410c',
        bg: '#fff7ed',
        border: '#ffedd5',
        text: '⏰ Due Tomorrow',
      };
    } else if (diffDays === 0) {
      return {
        label: 'Due Today',
        color: '#dc2626',
        bg: '#fef2f2',
        border: '#fecaca',
        text: '🔥 Due Today',
      };
    } else {
      const overdueDays = Math.abs(diffDays);
      return {
        label: `Overdue ${overdueDays}d`,
        color: '#b91c1c',
        bg: '#fef2f2',
        border: '#f87171',
        text: `🚨 Overdue by ${overdueDays}d`,
      };
    }
  };

  const filteredProjects = projects.filter((p) => {
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      (p.memberName || '').toLowerCase().includes(q) ||
      (p.projectName || '').toLowerCase().includes(q) ||
      (p.memberRole || '').toLowerCase().includes(q) ||
      (p.branch || '').toLowerCase().includes(q);

    const isOverdue = (() => {
      if (p.status === 'Completed' || !p.deadline) return false;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const parts = p.deadline.split('-');
      const d = new Date(parts[0], parts[1] - 1, parts[2]);
      return d < today;
    })();

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'overdue'
        ? isOverdue
        : String(p.status || '').toLowerCase() === statusFilter.toLowerCase());

    return matchesSearch && matchesStatus;
  });

  // Group by Project
  const groupedProjects = useMemo(() => {
    const map = new Map();
    filteredProjects.forEach((p) => {
      const key = (p.projectName || 'General').trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: p.id || key,
          name: p.projectName || 'General Project',
          branch: p.branch,
          description: p.description || '',
          deadline: p.deadline || '',
          status: p.status || 'In Progress',
          members: [],
        });
      }
      const proj = map.get(key);
      proj.members.push({
        id: p.id,
        name: p.memberName,
        role: p.memberRole || 'Developer',
        status: p.status || 'In Progress',
        deadline: p.deadline || '',
        description: p.description || '',
        emailProofUrl: p.emailProofUrl || '',
      });
      if (p.status === 'Completed' && proj.status !== 'In Progress') {
        proj.status = 'Completed';
      }
      if (p.status === 'In Progress') {
        proj.status = 'In Progress';
      }
    });
    return Array.from(map.values());
  }, [filteredProjects]);

  // Group by Employee
  const groupedEmployees = useMemo(() => {
    const map = new Map();
    filteredProjects.forEach((p) => {
      const key = (p.memberName || '').trim().toLowerCase();
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, {
          name: p.memberName,
          role: p.memberRole || 'Developer',
          branch: p.branch,
          projects: [],
        });
      }
      map.get(key).projects.push({
        id: p.id,
        name: p.projectName,
        role: p.memberRole || 'Developer',
        status: p.status || 'In Progress',
        deadline: p.deadline || '',
        projectLink: p.projectLink || '',
      });
    });
    return Array.from(map.values());
  }, [filteredProjects]);

  const totalMembers = new Set(projects.map((p) => (p.memberName || '').trim().toLowerCase())).size;
  const activeProjects = projects.filter((p) => p.status !== 'Completed').length;
  const completedProjects = projects.filter((p) => p.status === 'Completed').length;
  const overdueProjects = projects.filter((p) => {
    if (p.status === 'Completed' || !p.deadline) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const parts = p.deadline.split('-');
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d < today;
  }).length;

  return (
    <View style={styles.container}>
      {/* 4 KPI Cards Grid (Clickable Filter Cards) */}
      <View style={styles.kpiGrid}>
        {/* KPI 1: IT TEAM MEMBERS */}
        <TouchableOpacity
          style={[
            styles.kpiCard,
            {
              backgroundColor: viewMode === 'employees' ? '#f1f5f9' : '#f8fafc',
              borderColor: viewMode === 'employees' ? '#0284c7' : '#e2e8f0',
              borderWidth: viewMode === 'employees' ? 2 : 1,
            },
          ]}
          onPress={() => {
            setViewMode('employees');
            setStatusFilter('all');
            setExpandedMemberName(null);
          }}
          activeOpacity={0.7}
        >
          <View style={styles.kpiHeader}>
            <Text style={styles.kpiTitle}>
              IT TEAM MEMBERS {viewMode === 'employees' ? '✓' : ''}
            </Text>
            <Text style={{ fontSize: 13 }}>👤</Text>
          </View>
          <Text style={[styles.kpiVal, { color: '#0f172a' }]}>{totalMembers}</Text>
          <Text style={styles.kpiSub}>
            {viewMode === 'employees' ? 'Showing all members' : 'Tap to view members'}
          </Text>
        </TouchableOpacity>

        {/* KPI 2: ACTIVE PROJECTS */}
        <TouchableOpacity
          style={[
            styles.kpiCard,
            {
              backgroundColor: statusFilter === 'In Progress' ? '#dbeafe' : '#eff6ff',
              borderColor: statusFilter === 'In Progress' ? '#2563eb' : '#bfdbfe',
              borderWidth: statusFilter === 'In Progress' ? 2 : 1,
            },
          ]}
          onPress={() => {
            setViewMode('projects');
            setStatusFilter((prev) => (prev === 'In Progress' ? 'all' : 'In Progress'));
            setExpandedProjectId(null);
          }}
          activeOpacity={0.7}
        >
          <View style={styles.kpiHeader}>
            <Text style={[styles.kpiTitle, { color: '#1e40af' }]}>
              ACTIVE PROJECTS {statusFilter === 'In Progress' ? '✓' : ''}
            </Text>
            <Text style={{ fontSize: 13 }}>📂</Text>
          </View>
          <Text style={[styles.kpiVal, { color: '#1e40af' }]}>{activeProjects}</Text>
          <Text style={[styles.kpiSub, { color: '#2563eb' }]}>
            {statusFilter === 'In Progress' ? 'Filtered: Active only' : 'In progress (Tap to filter)'}
          </Text>
        </TouchableOpacity>

        {/* KPI 3: OVERDUE / ON TRACK */}
        <TouchableOpacity
          style={[
            styles.kpiCard,
            {
              backgroundColor:
                statusFilter === 'overdue'
                  ? '#fee2e2'
                  : overdueProjects > 0
                  ? '#fef2f2'
                  : '#f0fdf4',
              borderColor:
                statusFilter === 'overdue'
                  ? '#dc2626'
                  : overdueProjects > 0
                  ? '#fecaca'
                  : '#bbf7d0',
              borderWidth: statusFilter === 'overdue' ? 2 : 1,
            },
          ]}
          onPress={() => {
            setViewMode('projects');
            setStatusFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'));
            setExpandedProjectId(null);
          }}
          activeOpacity={0.7}
        >
          <View style={styles.kpiHeader}>
            <Text style={[styles.kpiTitle, { color: overdueProjects > 0 ? '#991b1b' : '#166534' }]}>
              {overdueProjects > 0 ? 'OVERDUE' : 'ON TRACK'} {statusFilter === 'overdue' ? '✓' : ''}
            </Text>
            <Text style={{ fontSize: 13 }}>{overdueProjects > 0 ? '🚨' : '✅'}</Text>
          </View>
          <Text style={[styles.kpiVal, { color: overdueProjects > 0 ? '#dc2626' : '#16a34a' }]}>
            {overdueProjects}
          </Text>
          <Text style={[styles.kpiSub, { color: overdueProjects > 0 ? '#ef4444' : '#16a34a' }]}>
            {statusFilter === 'overdue'
              ? 'Filtered: Overdue only'
              : overdueProjects > 0
              ? 'Needs attention (Tap to filter)'
              : 'Running on schedule'}
          </Text>
        </TouchableOpacity>

        {/* KPI 4: COMPLETED */}
        <TouchableOpacity
          style={[
            styles.kpiCard,
            {
              backgroundColor: statusFilter === 'Completed' ? '#dcfce7' : '#f0fdf4',
              borderColor: statusFilter === 'Completed' ? '#16a34a' : '#86efac',
              borderWidth: statusFilter === 'Completed' ? 2 : 1,
            },
          ]}
          onPress={() => {
            setViewMode('projects');
            setStatusFilter((prev) => (prev === 'Completed' ? 'all' : 'Completed'));
            setExpandedProjectId(null);
          }}
          activeOpacity={0.7}
        >
          <View style={styles.kpiHeader}>
            <Text style={[styles.kpiTitle, { color: '#14532d' }]}>
              COMPLETED {statusFilter === 'Completed' ? '✓' : ''}
            </Text>
            <Text style={{ fontSize: 13 }}>🎉</Text>
          </View>
          <Text style={[styles.kpiVal, { color: '#14532d' }]}>{completedProjects}</Text>
          <Text style={[styles.kpiSub, { color: '#16a34a' }]}>
            {statusFilter === 'Completed' ? 'Filtered: Completed only' : 'Delivered (Tap to filter)'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Input */}
      <TextInput
        style={styles.searchInput}
        placeholder="Search member, project or role..."
        placeholderTextColor="#94a3b8"
        value={search}
        onChangeText={setSearch}
        autoCapitalize="none"
        returnKeyType="search"
        blurOnSubmit={false}
      />

      {/* Status Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
        {[
          { key: 'all', label: `All (${projects.length})` },
          { key: 'In Progress', label: '⏳ In Progress' },
          { key: 'Under Review', label: '👀 Under Review' },
          { key: 'Completed', label: '✅ Completed' },
          { key: 'overdue', label: '🚨 Overdue' },
        ].map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterChip, statusFilter === f.key && styles.filterChipActive]}
            onPress={() => setStatusFilter(f.key)}
          >
            <Text style={[styles.filterChipText, statusFilter === f.key && styles.filterChipTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Directory Section Header & View Mode Switcher */}
      <View style={{ marginBottom: 10 }}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: '#0f172a' }}>
          IT Projects Directory ({viewMode === 'projects' ? groupedProjects.length : viewMode === 'employees' ? groupedEmployees.length : filteredProjects.length})
        </Text>
        <Text style={{ fontSize: 11, color: '#64748b' }}>
          {viewMode === 'projects' ? 'Projects with assigned team members' : viewMode === 'employees' ? 'IT employees and their active projects' : 'Live assignments and countdown deadlines'}
        </Text>
      </View>

      {/* View Mode Switcher */}
      <View style={styles.viewModeRow}>
        <TouchableOpacity
          style={[styles.viewModeBtn, viewMode === 'projects' && styles.viewModeBtnActive]}
          onPress={() => {
            setViewMode('projects');
            setExpandedProjectId(null);
          }}
          activeOpacity={0.8}
        >
          <Text style={[styles.viewModeBtnText, viewMode === 'projects' && styles.viewModeBtnTextActive]}>
            📁 By Projects ({groupedProjects.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.viewModeBtn, viewMode === 'employees' && styles.viewModeBtnActive]}
          onPress={() => {
            setViewMode('employees');
            setExpandedMemberName(null);
          }}
          activeOpacity={0.8}
        >
          <Text style={[styles.viewModeBtnText, viewMode === 'employees' && styles.viewModeBtnTextActive]}>
            👥 By Employees ({groupedEmployees.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.viewModeBtn, viewMode === 'list' && styles.viewModeBtnActive]}
          onPress={() => setViewMode('list')}
          activeOpacity={0.8}
        >
          <Text style={[styles.viewModeBtnText, viewMode === 'list' && styles.viewModeBtnTextActive]}>
            📋 Detailed ({filteredProjects.length})
          </Text>
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={{ padding: 30, alignItems: 'center' }}>
          <ActivityIndicator size="small" color="#0284c7" />
          <Text style={{ marginTop: 8, color: '#64748b', fontSize: 12 }}>Loading IT projects...</Text>
        </View>
      ) : filteredProjects.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>No IT Projects Found</Text>
          <Text style={styles.emptySub}>No active IT projects matching your filters for this branch.</Text>
        </View>
      ) : viewMode === 'projects' ? (
        // VIEW MODE 1: BY PROJECTS (Grouped with team members)
        groupedProjects.map((proj, pIdx) => {
          const isExpanded = expandedProjectId === proj.name;
          const isCompleted = proj.status === 'Completed';

          return (
            <View key={pIdx} style={styles.groupedProjCard}>
              <TouchableOpacity
                style={styles.groupedProjHeader}
                onPress={() => setExpandedProjectId(isExpanded ? null : proj.name)}
                activeOpacity={0.8}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                    <Text style={styles.groupedProjTitle}>{proj.name}</Text>
                    <View
                      style={[
                        styles.itStatusBadge,
                        isCompleted ? styles.itStatusBadgeCompleted : styles.itStatusBadgeProgress,
                      ]}
                    >
                      <Text
                        style={[
                          styles.itStatusBadgeText,
                          isCompleted ? styles.itStatusTextCompleted : styles.itStatusTextProgress,
                        ]}
                      >
                        {isCompleted ? '✓ Completed' : '⏳ In Progress'}
                      </Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <Text style={styles.groupedProjMetaText}>
                      👥 <Text style={{ fontWeight: '700', color: '#1e293b' }}>{proj.members.length} Member{proj.members.length > 1 ? 's' : ''}</Text>
                    </Text>
                    {proj.branch ? (
                      <Text style={styles.groupedProjMetaText}>
                        🏢 <Text style={{ fontWeight: '600' }}>{proj.branch}</Text>
                      </Text>
                    ) : null}
                    {proj.deadline ? (
                      <Text style={styles.groupedProjMetaText}>
                        📅 <Text style={{ fontWeight: '600' }}>{proj.deadline}</Text>
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.expandPill}>
                  <Text style={styles.expandPillText}>{isExpanded ? 'Hide ▲' : 'Members ▼'}</Text>
                </View>
              </TouchableOpacity>

              {isExpanded && (
                <View style={styles.groupedProjBody}>
                  {proj.description ? (
                    <View style={{ marginBottom: 10 }}>
                      <Text style={styles.groupedProjDescLabel}>Description:</Text>
                      <Text style={styles.groupedProjDescText}>{proj.description}</Text>
                    </View>
                  ) : null}

                  <Text style={styles.groupedMembersHeading}>
                    Assigned Team Members ({proj.members.length}):
                  </Text>

                  {proj.members.map((m, mIdx) => (
                    <View key={mIdx} style={styles.groupedMemberRow}>
                      <View style={styles.memberAvatarCircle}>
                        <Text style={styles.memberAvatarText}>
                          {(m.name || 'M')[0].toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1, paddingRight: 6 }}>
                        <Text style={styles.groupedMemberName}>{m.name}</Text>
                        <Text style={styles.groupedMemberRole}>{m.role || 'Developer'}</Text>
                      </View>
                      <View
                        style={[
                          styles.itStatusBadge,
                          m.status === 'Completed'
                            ? styles.itStatusBadgeCompleted
                            : styles.itStatusBadgeProgress,
                        ]}
                      >
                        <Text
                          style={[
                            styles.itStatusBadgeText,
                            m.status === 'Completed'
                              ? styles.itStatusTextCompleted
                              : styles.itStatusTextProgress,
                          ]}
                        >
                          {m.status || 'In Progress'}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })
      ) : viewMode === 'employees' ? (
        // VIEW MODE 2: BY EMPLOYEES (Grouped with projects)
        groupedEmployees.map((emp, eIdx) => {
          const isExpanded = expandedMemberName === emp.name;

          return (
            <View key={eIdx} style={styles.groupedProjCard}>
              <TouchableOpacity
                style={styles.groupedProjHeader}
                onPress={() => setExpandedMemberName(isExpanded ? null : emp.name)}
                activeOpacity={0.8}
              >
                <View style={styles.memberAvatarCircleBig}>
                  <Text style={styles.memberAvatarTextBig}>
                    {(emp.name || 'E')[0].toUpperCase()}
                  </Text>
                </View>

                <View style={{ flex: 1, paddingHorizontal: 10 }}>
                  <Text style={styles.groupedProjTitle}>{emp.name}</Text>
                  <Text style={styles.groupedMemberRole}>{emp.role || 'Developer'}</Text>
                </View>

                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={styles.itProjectsCountBadge}>
                    <Text style={styles.itProjectsCountBadgeText}>
                      💼 {emp.projects.length} Project{emp.projects.length > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 10, color: '#0284c7', fontWeight: '700' }}>
                    {isExpanded ? 'Hide ▲' : 'View Projects ▼'}
                  </Text>
                </View>
              </TouchableOpacity>

              {isExpanded && (
                <View style={styles.groupedProjBody}>
                  <Text style={styles.groupedMembersHeading}>
                    Projects Worked On by {emp.name}:
                  </Text>

                  {emp.projects.map((ep, epIdx) => (
                    <View key={epIdx} style={styles.groupedMemberRow}>
                      <View style={{ flex: 1, paddingRight: 6 }}>
                        <Text style={styles.groupedMemberName}>{ep.name}</Text>
                        <Text style={styles.groupedMemberRole}>Role: {ep.role || emp.role}</Text>
                        {!!ep.projectLink && (
                          <TouchableOpacity
                            onPress={() => {
                              const url = /^https?:\/\//i.test(ep.projectLink) ? ep.projectLink : `https://${ep.projectLink}`;
                              Linking.openURL(url).catch(() => {});
                            }}
                            style={{ marginTop: 6, alignSelf: 'flex-start', backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}
                            activeOpacity={0.7}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '700', color: '#1d4ed8' }} numberOfLines={1}>
                              🔗 {ep.projectLink}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                      <View
                        style={[
                          styles.itStatusBadge,
                          ep.status === 'Completed'
                            ? styles.itStatusBadgeCompleted
                            : styles.itStatusBadgeProgress,
                        ]}
                      >
                        <Text
                          style={[
                            styles.itStatusBadgeText,
                            ep.status === 'Completed'
                              ? styles.itStatusTextCompleted
                              : styles.itStatusTextProgress,
                          ]}
                        >
                          {ep.status || 'In Progress'}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })
      ) : (
        // VIEW MODE 3: DETAILED ROWS (Original)
        filteredProjects.map((proj) => {
          const deadlineInfo = getDeadlineStatus(proj.deadline, proj.status);
          const proofUrl = proj.emailProofUrl
            ? (proj.emailProofUrl.startsWith('http') ? proj.emailProofUrl : `https://api.jobs.forgeindiaconnect.in${proj.emailProofUrl}`)
            : null;

          return (
            <View key={proj.id} style={styles.projectCard}>
              {/* Member Name + Role + Branch + Countdown Badge */}
              <View style={styles.cardTopRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.memberName}>{proj.memberName}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                    <View style={styles.roleTag}>
                      <Text style={styles.roleTagText}>{proj.memberRole || 'Developer'}</Text>
                    </View>
                    <View style={styles.branchTag}>
                      <Text style={styles.branchTagText}>🏢 {proj.branch || 'Branch'}</Text>
                    </View>
                  </View>
                </View>

                {/* Remaining Live Time Countdown Badge */}
                <View style={[styles.countdownBadge, { backgroundColor: deadlineInfo.bg, borderColor: deadlineInfo.border }]}>
                  <Text style={[styles.countdownText, { color: deadlineInfo.color }]}>
                    {deadlineInfo.text}
                  </Text>
                </View>
              </View>

              {/* Project Title & Description Box */}
              <View style={styles.descBox}>
                <Text style={styles.projectName}>💻 {proj.projectName}</Text>
                {proj.description ? (
                  <Text style={styles.projectDesc} numberOfLines={3}>
                    {proj.description}
                  </Text>
                ) : null}
              </View>

              {/* Deadline & Email Proof */}
              <View style={styles.metaRow}>
                <Text style={styles.deadlineText}>
                  📅 Deadline: <Text style={{ fontWeight: '800', color: '#0f172a' }}>{proj.deadline || 'N/A'}</Text>
                </Text>

                {proofUrl && (
                  <TouchableOpacity
                    style={styles.proofBtn}
                    onPress={() => setViewProofModal(proofUrl)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.proofBtnText}>👁️ Email Proof</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* Status Footer */}
              <View style={styles.cardFooter}>
                <View style={[styles.statusTag, { backgroundColor: proj.status === 'Completed' ? '#dcfce7' : '#e0f2fe' }]}>
                  <Text style={[styles.statusTagText, { color: proj.status === 'Completed' ? '#15803d' : '#0369a1' }]}>
                    ● {proj.status || 'In Progress'}
                  </Text>
                </View>
                {proj.branchManagerName && (
                  <Text style={styles.managerText}>Mgr: {proj.branchManagerName}</Text>
                )}
              </View>
            </View>
          );
        })
      )}

      {/* Proof Lightbox Modal */}
      <Modal visible={!!viewProofModal} transparent animationType="fade" onRequestClose={() => setViewProofModal(null)}>
        <View style={styles.proofBackdrop}>
          <View style={styles.proofModalCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={{ fontSize: 15, fontWeight: '800', color: '#0f172a' }}>Email Proof Screenshot</Text>
              <TouchableOpacity onPress={() => setViewProofModal(null)} style={{ padding: 4 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: '#64748b' }}>✕</Text>
              </TouchableOpacity>
            </View>
            {viewProofModal && (
              <Image source={{ uri: viewProofModal }} style={styles.proofImage} resizeMode="contain" />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  kpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  kpiTitle: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.3,
  },
  kpiVal: {
    fontSize: 20,
    fontWeight: '900',
    marginVertical: 2,
  },
  kpiSub: {
    fontSize: 9.5,
    color: '#64748b',
    fontWeight: '600',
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
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
    marginRight: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterChipActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#fff',
  },
  emptyBox: {
    backgroundColor: '#fff',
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
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 4,
  },
  projectCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    gap: 8,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  memberName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  roleTag: {
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  roleTagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0369a1',
  },
  branchTag: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  branchTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1e40af',
  },
  countdownBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  countdownText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  descBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
  },
  projectName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  projectDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 3,
    lineHeight: 15,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
  },
  deadlineText: {
    fontSize: 11,
    color: '#64748b',
  },
  proofBtn: {
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  proofBtnText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 6,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  statusTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  managerText: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600',
  },
  proofBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  proofModalCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    width: '100%',
    maxHeight: '80%',
  },
  proofImage: {
    width: '100%',
    height: 350,
    borderRadius: 8,
  },

  // View Mode Switcher
  viewModeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  viewModeBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  viewModeBtnActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  viewModeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  viewModeBtnTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },

  // Grouped Card Styles
  groupedProjCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
    overflow: 'hidden',
  },
  groupedProjHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  groupedProjTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  groupedProjMetaText: {
    fontSize: 11,
    color: '#64748b',
  },
  expandPill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  expandPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1d4ed8',
  },
  groupedProjBody: {
    padding: 12,
    backgroundColor: '#f8fafc',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  groupedProjDescLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 2,
  },
  groupedProjDescText: {
    fontSize: 11,
    color: '#334155',
    lineHeight: 16,
  },
  groupedMembersHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 6,
    marginTop: 2,
  },
  groupedMemberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 8,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  memberAvatarCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  memberAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1e40af',
  },
  memberAvatarCircleBig: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  memberAvatarTextBig: {
    fontSize: 14,
    fontWeight: '800',
    color: '#2563eb',
  },
  groupedMemberName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0f172a',
  },
  groupedMemberRole: {
    fontSize: 10,
    color: '#64748b',
    marginTop: 1,
  },
  itStatusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  itStatusBadgeCompleted: {
    backgroundColor: '#dcfce7',
    borderColor: '#86efac',
  },
  itStatusBadgeProgress: {
    backgroundColor: '#fef3c7',
    borderColor: '#fde68a',
  },
  itStatusBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  itStatusTextCompleted: {
    color: '#15803d',
  },
  itStatusTextProgress: {
    color: '#b45309',
  },
  itProjectsCountBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  itProjectsCountBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
  },
});

