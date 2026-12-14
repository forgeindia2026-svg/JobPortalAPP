import {AppRegistry} from 'react-native';
import {
  getMessaging,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import App from './App';
import {name as appName} from './app.json';

try {
  const messagingInstance = getMessaging();
  setBackgroundMessageHandler(messagingInstance, async remoteMessage => {
    console.log('FCM Background message:', remoteMessage?.messageId);
  });
} catch (err) {
  console.warn('FCM background handler registration failed:', err);
}

AppRegistry.registerComponent(appName, () => App);
