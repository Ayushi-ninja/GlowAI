import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  Platform
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NotificationService from '../services/NotificationService';
import { api } from '../services/api';

const SETTINGS_KEY = 'glowai_notification_settings';

const DAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
];

function toApiPayload(settings: NotificationSettings) {
  return {
    am_reminder_enabled: settings.routineReminders,
    am_reminder_time: settings.morningTime,
    pm_reminder_enabled: settings.routineReminders,
    pm_reminder_time: settings.eveningTime,
    timezone: 'Asia/Kolkata',
    weekly_reports_enabled: settings.weeklyProgress,
    weekly_report_day: DAY_NAMES[settings.weeklyDay] || 'Sunday',
    weekly_report_time: settings.weeklyTime,
    community_notifications_enabled: settings.communityUpdates,
    pro_reminders_enabled: settings.progressAchievements,
    email_notifications_enabled: true,
  };
}

function fromApiPreferences(prefs: Record<string, any>, fallback: NotificationSettings): NotificationSettings {
  const dayIndex = DAY_NAMES.indexOf(prefs.weekly_report_day || 'Sunday');
  return {
    ...fallback,
    routineReminders: !!(prefs.am_reminder_enabled || prefs.pm_reminder_enabled),
    morningTime: prefs.am_reminder_time || fallback.morningTime,
    eveningTime: prefs.pm_reminder_time || fallback.eveningTime,
    weeklyProgress: prefs.weekly_reports_enabled ?? fallback.weeklyProgress,
    weeklyDay: dayIndex >= 0 ? dayIndex : fallback.weeklyDay,
    weeklyTime: prefs.weekly_report_time || fallback.weeklyTime,
    communityUpdates: prefs.community_notifications_enabled ?? fallback.communityUpdates,
    progressAchievements: prefs.pro_reminders_enabled ?? fallback.progressAchievements,
  };
}

const theme = {
  colors: {
    primary: '#C9847A',
    secondary: '#7A9E87',
    accent: '#B8935A',
    background: '#FAF7F2',
    surface: '#FFFFFF',
    text: '#2C2420',
    textSecondary: '#8C8078'
  }
};

interface NotificationSettings {
  routineReminders: boolean;
  morningTime: string;
  eveningTime: string;
  weeklyProgress: boolean;
  weeklyDay: number;
  weeklyTime: string;
  communityUpdates: boolean;
  progressAchievements: boolean;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

const NotificationsScreen: React.FC = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [settings, setSettings] = useState<NotificationSettings>({
    routineReminders: true,
    morningTime: '07:00',
    eveningTime: '21:00',
    weeklyProgress: true,
    weeklyDay: 0, // Sunday
    weeklyTime: '10:00',
    communityUpdates: true,
    progressAchievements: true,
    soundEnabled: true,
    vibrationEnabled: true
  });

  const daysOfWeek = [
    'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
  ];

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);

      const hasPermission = await NotificationService.requestPermissions();
      setPermissionsGranted(hasPermission);

      const stored = await AsyncStorage.getItem(SETTINGS_KEY);
      let next = settings;
      if (stored) {
        next = { ...next, ...JSON.parse(stored) };
      }

      try {
        const { data } = await api.get('/api/user/notifications/preferences');
        if (data?.preferences) {
          next = fromApiPreferences(data.preferences, next);
        }
      } catch {
        /* offline / not signed in — keep local */
      }

      setSettings(next);
    } catch (error) {
      console.error('Error loading notification settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const persistSettings = async (next: NotificationSettings) => {
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch (error) {
      console.error('Error saving notification settings:', error);
    }
    try {
      await api.post('/api/user/notifications/preferences', toApiPayload(next));
    } catch {
      /* server sync optional when signed out */
    }
  };

  const handlePermissionRequest = async () => {
    try {
      const granted = await NotificationService.requestPermissions();
      setPermissionsGranted(granted);
      
      if (granted) {
        Alert.alert('Success', 'Notifications enabled successfully!');
      } else {
        Alert.alert('Permission Denied', 'Please enable notifications in your device settings.');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to request notification permissions.');
    }
  };

  const handleSettingChange = async (key: keyof NotificationSettings, value: any) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    await persistSettings(newSettings);

    if (key === 'routineReminders') {
      await NotificationService.scheduleRoutineReminders(
        newSettings.morningTime,
        newSettings.eveningTime,
        value
      );
    } else if (key === 'weeklyProgress') {
      await NotificationService.scheduleWeeklyProgressReminder(
        newSettings.weeklyDay,
        newSettings.weeklyTime,
        value
      );
    }
  };

  const handleTimeChange = async (key: 'morningTime' | 'eveningTime' | 'weeklyTime', time: string) => {
    const newSettings = { ...settings, [key]: time };
    setSettings(newSettings);
    await persistSettings(newSettings);

    if (key === 'morningTime' || key === 'eveningTime') {
      await NotificationService.scheduleRoutineReminders(
        newSettings.morningTime,
        newSettings.eveningTime,
        newSettings.routineReminders
      );
    } else if (key === 'weeklyTime') {
      await NotificationService.scheduleWeeklyProgressReminder(
        newSettings.weeklyDay,
        newSettings.weeklyTime,
        newSettings.weeklyProgress
      );
    }
  };

  const testNotification = (type: 'routine' | 'progress' | 'community') => {
    switch (type) {
      case 'routine':
        NotificationService.showImmediateNotification({
          title: 'Test Routine Reminder',
          message: 'This is a test notification for your skincare routine!',
          channelId: 'routine-reminders'
        });
        break;
      case 'progress':
        NotificationService.showProgressAchievement('milestone', '5 routines');
        break;
      case 'community':
        NotificationService.showCommunityNotification('new_post', 'Test User', 'Test post content');
        break;
    }
  };

  const renderPermissionCard = () => (
    <View style={styles.permissionCard}>
      <View style={styles.permissionHeader}>
        <Icon name="bell" size={24} color={theme.colors.primary} />
        <View style={styles.permissionText}>
          <Text style={styles.permissionTitle}>Enable Notifications</Text>
          <Text style={styles.permissionSubtitle}>
            Get reminders for your skincare routine and progress updates
          </Text>
        </View>
      </View>
      
      <TouchableOpacity 
        style={styles.permissionButton}
        onPress={handlePermissionRequest}
      >
        <Text style={styles.permissionButtonText}>
          {permissionsGranted ? 'Permissions Granted' : 'Enable Notifications'}
        </Text>
      </TouchableOpacity>
    </View>
  );

  const renderSettingItem = (
    title: string,
    subtitle: string,
    value: boolean,
    onToggle: (value: boolean) => void,
    testAction?: () => void
  ) => (
    <View style={styles.settingItem}>
      <View style={styles.settingContent}>
        <Text style={styles.settingTitle}>{title}</Text>
        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>
      
      <View style={styles.settingControls}>
        <Switch
          value={value}
          onValueChange={onToggle}
          trackColor={{ false: '#F2DDD9', true: theme.colors.primary }}
          thumbColor={{ false: '#FFFFFF', true: '#FFFFFF' }}
          disabled={!permissionsGranted}
        />
        
        {testAction && (
          <TouchableOpacity 
            style={styles.testButton}
            onPress={testAction}
            disabled={!permissionsGranted || !value}
          >
            <Icon name="test-tube" size={16} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderTimeSetting = (
    title: string,
    subtitle: string,
    value: string,
    onChange: (time: string) => void,
    enabled: boolean
  ) => (
    <View style={styles.settingItem}>
      <View style={styles.settingContent}>
        <Text style={styles.settingTitle}>{title}</Text>
        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>
      
      <View style={styles.timeContainer}>
        <Text style={[
          styles.timeText,
          !enabled && styles.timeTextDisabled
        ]}>
          {value}
        </Text>
      </View>
    </View>
  );

  const renderDaySelector = () => (
    <View style={styles.settingItem}>
      <View style={styles.settingContent}>
        <Text style={styles.settingTitle}>Weekly Progress Day</Text>
        <Text style={styles.settingSubtitle}>Choose day for weekly progress reminder</Text>
      </View>
      
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={styles.daySelector}
      >
        {daysOfWeek.map((day, index) => (
          <TouchableOpacity
            key={index}
            style={[
              styles.dayButton,
              settings.weeklyDay === index && styles.dayButtonSelected
            ]}
            onPress={() => handleSettingChange('weeklyDay', index)}
            disabled={!permissionsGranted || !settings.weeklyProgress}
          >
            <Text style={[
              styles.dayButtonText,
              settings.weeklyDay === index && styles.dayButtonTextSelected
            ]}>
              {day.substring(0, 3)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading notification settings...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-left" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {!permissionsGranted && renderPermissionCard()}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Routine Reminders</Text>
          
          {renderSettingItem(
            'Daily Routine Reminders',
            'Get notified for morning and evening skincare routines',
            settings.routineReminders,
            (value) => handleSettingChange('routineReminders', value),
            () => testNotification('routine')
          )}

          {renderTimeSetting(
            'Morning Time',
            'When to receive morning routine reminder',
            settings.morningTime,
            (time) => handleTimeChange('morningTime', time),
            permissionsGranted && settings.routineReminders
          )}

          {renderTimeSetting(
            'Evening Time',
            'When to receive evening routine reminder',
            settings.eveningTime,
            (time) => handleTimeChange('eveningTime', time),
            permissionsGranted && settings.routineReminders
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Progress Tracking</Text>
          
          {renderSettingItem(
            'Weekly Progress Reminder',
            'Get reminded to track your skin progress weekly',
            settings.weeklyProgress,
            (value) => handleSettingChange('weeklyProgress', value),
            () => testNotification('progress')
          )}

          {renderDaySelector()}

          {renderTimeSetting(
            'Weekly Time',
            'When to receive weekly progress reminder',
            settings.weeklyTime,
            (time) => handleTimeChange('weeklyTime', time),
            permissionsGranted && settings.weeklyProgress
          )}

          {renderSettingItem(
            'Progress Achievements',
            'Celebrate milestones and improvements',
            settings.progressAchievements,
            (value) => handleSettingChange('progressAchievements', value)
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Community Updates</Text>
          
          {renderSettingItem(
            'Community Activity',
            'Get notified about new posts and interactions',
            settings.communityUpdates,
            (value) => handleSettingChange('communityUpdates', value),
            () => testNotification('community')
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notification Settings</Text>
          
          {renderSettingItem(
            'Sound',
            'Play sound for notifications',
            settings.soundEnabled,
            (value) => handleSettingChange('soundEnabled', value)
          )}

          {renderSettingItem(
            'Vibration',
            'Vibrate for notifications',
            settings.vibrationEnabled,
            (value) => handleSettingChange('vibrationEnabled', value)
          )}
        </View>

        <View style={styles.footer}>
          <TouchableOpacity 
            style={styles.clearButton}
            onPress={() => {
              Alert.alert(
                'Clear All Notifications',
                'This will cancel all scheduled notifications. Are you sure?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { 
                    text: 'Clear All', 
                    style: 'destructive',
                    onPress: async () => {
                      await NotificationService.cancelAllNotifications();
                      Alert.alert('Success', 'All notifications cleared');
                    }
                  }
                ]
              );
            }}
          >
            <Icon name="notification-clear-all" size={20} color={theme.colors.primary} />
            <Text style={styles.clearButtonText}>Clear All Notifications</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: theme.colors.textSecondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: theme.colors.text,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  permissionCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  permissionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  permissionText: {
    flex: 1,
    marginLeft: 12,
  },
  permissionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 4,
  },
  permissionSubtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
  permissionButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  permissionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 12,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  settingContent: {
    flex: 1,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: theme.colors.text,
    marginBottom: 4,
  },
  settingSubtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
  settingControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  testButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeContainer: {
    backgroundColor: theme.colors.background,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  timeText: {
    fontSize: 16,
    fontWeight: '500',
    color: theme.colors.primary,
  },
  timeTextDisabled: {
    color: theme.colors.textSecondary,
  },
  daySelector: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  dayButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: '#F2DDD9',
  },
  dayButtonSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  dayButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: theme.colors.text,
  },
  dayButtonTextSelected: {
    color: '#FFFFFF',
  },
  footer: {
    marginTop: 24,
    marginBottom: 32,
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  clearButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.primary,
    marginLeft: 8,
  },
});

export default NotificationsScreen;
