import { Platform, PermissionsAndroid, Alert, DeviceEventEmitter } from 'react-native';
import {
  getMessaging,
  requestPermission,
  getToken,
  onTokenRefresh,
  onMessage,
  onNotificationOpenedApp,
  getInitialNotification,
} from '@react-native-firebase/messaging';
import notifee, { AndroidImportance, AuthorizationStatus, EventType } from '@notifee/react-native';
import api from './api';

const CHANNEL_ID = 'ad_updates';
// Firebase AuthorizationStatus: AUTHORIZED = 1, PROVISIONAL = 2
const AUTH_AUTHORIZED = 1;
const AUTH_PROVISIONAL = 2;

const recentShownNotifs = new Map();

export async function displayLocalAdminNotification({ title, body, data = {} }) {
  try {
    const dedupKey = `${String(title || '').trim()}|${String(body || '').trim()}`;
    const now = Date.now();
    const prevTs = recentShownNotifs.get(dedupKey);
    if (prevTs && now - prevTs < 12000) {
      return;
    }
    recentShownNotifs.set(dedupKey, now);
    if (recentShownNotifs.size > 40) {
      const firstKey = recentShownNotifs.keys().next().value;
      recentShownNotifs.delete(firstKey);
    }

    await ensureNotificationChannel();
    await notifee.displayNotification({
      title: String(title || '🔔 Admin Alert'),
      body: String(body || 'New update received in RecruitPro.'),
      data: data || {},
      android: {
        channelId: CHANNEL_ID,
        smallIcon: 'ic_notification',
        color: '#f59e0b',
        importance: AndroidImportance.HIGH,
        pressAction: { id: 'default' },
        sound: 'default',
      },
    });
  } catch (err) {
    console.warn('Local notification display error:', err?.message || err);
  }
}

async function ensureNotificationChannel() {
  if (Platform.OS !== 'android') return;
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Admin Alerts & Updates',
    description: 'Notifications for new applications, HR status changes, and ad updates',
    importance: AndroidImportance.HIGH,
    sound: 'default',
    vibration: true,
  });
}

async function requestPushPermission(messagingInstance) {
  try {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
    }
  } catch (e) {
    console.warn('POST_NOTIFICATIONS permission error:', e);
  }

  try {
    const settings = await notifee.requestPermission();
    if (settings.authorizationStatus === AuthorizationStatus.DENIED) {
      Alert.alert(
        'Notifications Disabled',
        'HR Ad updates & alerts varathuku Notification permission Allow pannunga.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => notifee.openNotificationSettings() },
        ]
      );
      return false;
    }
  } catch (e) {
    console.warn('Notifee requestPermission error:', e);
  }

  const authStatus = await requestPermission(messagingInstance);
  return authStatus === AUTH_AUTHORIZED || authStatus === AUTH_PROVISIONAL;
}

async function syncTokenToServer(token, role, userId) {
  if (!token || !['admin', 'hr', 'wfh_hr', 'agent'].includes(role)) return;
  try {
    await api.post('/api/users/fcm-token', { token, role, userId });
  } catch (err) {
    console.warn('Failed to sync FCM token:', err?.message || err);
  }
}

export async function requestStartupNotificationPermission() {
  try {
    await ensureNotificationChannel();
    const messagingInstance = getMessaging();
    await new Promise(resolve => setTimeout(resolve, 800));
    await requestPushPermission(messagingInstance);
  } catch (e) {
    console.warn('Startup notification permission error:', e?.message || e);
  }
}

export function initAdminPushNotifications(currentUser, onNavigateTab) {
  if (!currentUser || currentUser.role !== 'admin') {
    return () => {};
  }

  const handleNotificationNavigation = (data) => {
    if (!onNavigateTab || !data?.type) return;
    if (data.type === 'attendance_login' || data.type === 'attendance_logout' || data.type === 'attendance_break') {
      onNavigateTab('hr_attendance');
    } else if (data.type === 'office_expense') {
      onNavigateTab('office_expenses');
    } else if (data.type === 'it_daily_report') {
      onNavigateTab('it_team_reports');
    } else if (data.type === 'tl_daily_report') {
      onNavigateTab('dashboard');
    } else if (data.type === 'ad_status_update') {
      onNavigateTab('ads');
    } else if (data.type === 'new_application' || data.type === 'application_status_update') {
      onNavigateTab('applications');
    }
  };

  let unsubMessage = () => {};
  let unsubTokenRefresh = () => {};
  let unsubOpened = () => {};
  let unsubNotifee = () => {};
  let isMounted = true;

  (async () => {
    try {
      // Wait briefly so MainActivity is attached before showing Android 13+ permission dialog
      await new Promise(resolve => setTimeout(resolve, 800));
      if (!isMounted) return;
      const messagingInstance = getMessaging();
      await ensureNotificationChannel();
      const granted = await requestPushPermission(messagingInstance);
      if (!isMounted) return;

      try {
        const token = await getToken(messagingInstance);
        if (token && isMounted) {
          await syncTokenToServer(token, currentUser.role, currentUser.id || currentUser._id);
        }
      } catch (tokErr) {
        console.warn('FCM getToken error:', tokErr?.message || tokErr);
      }

      if (!granted || !isMounted) return;

      unsubTokenRefresh = onTokenRefresh(messagingInstance, newToken => {
        syncTokenToServer(newToken, currentUser.role, currentUser.id || currentUser._id);
      });

      unsubMessage = onMessage(messagingInstance, async remoteMessage => {
        const title =
          remoteMessage?.notification?.title ||
          remoteMessage?.data?.title ||
          '🔔 Admin Alert';
        const body =
          remoteMessage?.notification?.body ||
          remoteMessage?.data?.body ||
          'New update received in RecruitPro.';
        const data = remoteMessage?.data || {};

        DeviceEventEmitter.emit('admin_notification_received', {
          title,
          body,
          data,
          type: data?.type || 'general',
        });

        await displayLocalAdminNotification({ title, body, data });
      });

      unsubOpened = onNotificationOpenedApp(messagingInstance, remoteMessage => {
        handleNotificationNavigation(remoteMessage?.data);
      });

      const initialMsg = await getInitialNotification(messagingInstance);
      if (initialMsg?.data) {
        handleNotificationNavigation(initialMsg.data);
      }

      unsubNotifee = notifee.onForegroundEvent(({ type, detail }) => {
        if (type === EventType.PRESS && detail?.notification?.data) {
          handleNotificationNavigation(detail.notification.data);
        }
      });
    } catch (err) {
      console.warn('Push notification init error:', err?.message || err);
    }
  })();

  return () => {
    isMounted = false;
    unsubMessage();
    unsubTokenRefresh();
    unsubOpened();
    unsubNotifee();
  };
}

export function initHrPushNotifications(currentUser, onNotificationTap) {
  if (!currentUser || !['hr', 'wfh_hr', 'agent'].includes(currentUser.role)) {
    return () => {};
  }

  const uid = currentUser.id || currentUser._id;
  let unsubMessage = () => {};
  let unsubTokenRefresh = () => {};
  let unsubOpened = () => {};
  let unsubNotifee = () => {};
  let isMounted = true;

  (async () => {
    try {
      await new Promise(resolve => setTimeout(resolve, 900));
      if (!isMounted) return;
      const messagingInstance = getMessaging();
      await ensureNotificationChannel();
      const granted = await requestPushPermission(messagingInstance);
      if (!isMounted) return;

      try {
        const token = await getToken(messagingInstance);
        if (token && isMounted && uid) {
          await syncTokenToServer(token, currentUser.role, uid);
        }
      } catch (tokErr) {
        console.warn('HR FCM getToken error:', tokErr?.message || tokErr);
      }

      if (!granted || !isMounted) return;

      unsubTokenRefresh = onTokenRefresh(messagingInstance, newToken => {
        if (uid) syncTokenToServer(newToken, currentUser.role, uid);
      });

      unsubMessage = onMessage(messagingInstance, async remoteMessage => {
        const title =
          remoteMessage?.notification?.title ||
          remoteMessage?.data?.title ||
          '📞 Candidate Call Request';
        const body =
          remoteMessage?.notification?.body ||
          remoteMessage?.data?.body ||
          'A candidate requested a callback.';
        const data = remoteMessage?.data || {};

        DeviceEventEmitter.emit('hr_notification_received', {
          title,
          body,
          data,
          type: data?.type || 'call_request',
        });

        await displayLocalAdminNotification({ title, body, data });
      });

      unsubOpened = onNotificationOpenedApp(messagingInstance, remoteMessage => {
        if (onNotificationTap) onNotificationTap(remoteMessage?.data);
      });

      const initialMsg = await getInitialNotification(messagingInstance);
      if (initialMsg?.data && onNotificationTap) {
        onNotificationTap(initialMsg.data);
      }

      unsubNotifee = notifee.onForegroundEvent(({ type, detail }) => {
        if (type === EventType.PRESS && detail?.notification?.data && onNotificationTap) {
          onNotificationTap(detail.notification.data);
        }
      });
    } catch (err) {
      console.warn('HR Push notification init error:', err?.message || err);
    }
  })();

  return () => {
    isMounted = false;
    unsubMessage();
    unsubTokenRefresh();
    unsubOpened();
    unsubNotifee();
  };
}
