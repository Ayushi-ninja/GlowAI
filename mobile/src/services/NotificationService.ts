import PushNotification from 'react-native-push-notification';
import { Platform, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface NotificationConfig {
  title: string;
  message: string;
  data?: any;
  channelId?: string;
  priority?: 'default' | 'high' | 'max' | 'low' | 'min';
  sound?: string;
  vibrate?: boolean;
  actions?: Array<{
    id: string;
    title: string;
    icon?: string;
  }>;
}

interface ScheduledNotification {
  id: string;
  date: Date;
  config: NotificationConfig;
}

class NotificationService {
  private static instance: NotificationService;
  private scheduledNotifications: Map<string, ScheduledNotification> = new Map();

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  static async initialize(): Promise<void> {
    try {
      // Configure push notifications
      PushNotification.configure({
        // Called when a notification is received while the app is in foreground
        onNotification: function (notification) {
          if (notification.userInteraction) {
            // User tapped on notification
            NotificationService.handleNotificationPress(notification);
          }
          
          // Return true to show notification
          return notification.foreground ? true : false;
        },

        // Called when notification is displayed
        onAction: function (notification) {
          console.log('Notification action pressed:', notification);
          NotificationService.handleNotificationAction(notification);
        },

        // Called when token is generated (iOS only)
        onRegistrationError: function (err) {
          console.error('Push notification registration error:', err);
          Alert.alert('Error', 'Failed to register for push notifications');
        },

        // Android-specific configuration
        permissions: {
          alert: true,
          badge: true,
          sound: true,
        },

        // Request permissions (iOS)
        requestPermissions: Platform.OS === 'ios',
      });

      // Create notification channels for Android
      if (Platform.OS === 'android') {
        PushNotification.createChannel(
          {
            channelId: 'routine-reminders',
            channelName: 'Routine Reminders',
            channelDescription: 'Daily skincare routine reminders',
            playSound: true,
            soundName: 'default',
            importance: 4,
            vibrate: true,
          },
          (created) => console.log('Routine reminders channel created:', created)
        );

        PushNotification.createChannel(
          {
            channelId: 'progress-updates',
            channelName: 'Progress Updates',
            channelDescription: 'Skin progress and achievement notifications',
            playSound: true,
            soundName: 'default',
            importance: 3,
            vibrate: true,
          },
          (created) => console.log('Progress updates channel created:', created)
        );

        PushNotification.createChannel(
          {
            channelId: 'community-updates',
            channelName: 'Community Updates',
            channelDescription: 'New posts and community activity',
            playSound: true,
            soundName: 'default',
            importance: 2,
            vibrate: false,
          },
          (created) => console.log('Community updates channel created:', created)
        );
      }

      // Load scheduled notifications from storage
      await NotificationService.loadScheduledNotifications();

      console.log('Push notification service initialized');
    } catch (error) {
      console.error('Error initializing notification service:', error);
    }
  }

  static async requestPermissions(): Promise<boolean> {
    try {
      if (Platform.OS === 'ios') {
        const result = await PushNotification.requestPermissions();
        return result;
      } else {
        // Android permissions are requested during initialization
        return true;
      }
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
      return false;
    }
  }

  static async scheduleNotification(
    id: string,
    date: Date,
    config: NotificationConfig
  ): Promise<void> {
    try {
      const notification: any = {
        ...config,
        date: date.getTime(),
        id: id,
      };

      // Add channel for Android
      if (Platform.OS === 'android') {
        notification.channelId = config.channelId || 'routine-reminders';
      }

      PushNotification.localNotificationSchedule(notification);

      // Store scheduled notification
      const scheduledNotification: ScheduledNotification = {
        id,
        date,
        config
      };

      NotificationService.scheduledNotifications.set(id, scheduledNotification);
      await NotificationService.saveScheduledNotifications();

      console.log('Notification scheduled:', id, date);
    } catch (error) {
      console.error('Error scheduling notification:', error);
    }
  }

  static async cancelNotification(id: string): Promise<void> {
    try {
      PushNotification.cancelLocalNotifications({ id });
      
      NotificationService.scheduledNotifications.delete(id);
      await NotificationService.saveScheduledNotifications();

      console.log('Notification cancelled:', id);
    } catch (error) {
      console.error('Error cancelling notification:', error);
    }
  }

  static async cancelAllNotifications(): Promise<void> {
    try {
      PushNotification.cancelAllLocalNotifications();
      
      NotificationService.scheduledNotifications.clear();
      await NotificationService.saveScheduledNotifications();

      console.log('All notifications cancelled');
    } catch (error) {
      console.error('Error cancelling all notifications:', error);
    }
  }

  static showImmediateNotification(config: NotificationConfig): void {
    try {
      const notification: any = {
        ...config,
        id: Date.now().toString(),
      };

      // Add channel for Android
      if (Platform.OS === 'android') {
        notification.channelId = config.channelId || 'routine-reminders';
      }

      PushNotification.localNotification(notification);
    } catch (error) {
      console.error('Error showing immediate notification:', error);
    }
  }

  static async scheduleRoutineReminders(
    morningTime: string,
    eveningTime: string,
    enabled: boolean
  ): Promise<void> {
    try {
      // Cancel existing routine reminders
      await NotificationService.cancelNotification('morning-routine');
      await NotificationService.cancelNotification('evening-routine');

      if (!enabled) {
        return;
      }

      // Parse times (format: "HH:mm")
      const [morningHour, morningMinute] = morningTime.split(':').map(Number);
      const [eveningHour, eveningMinute] = eveningTime.split(':').map(Number);

      // Schedule morning routine reminder
      const morningDate = new Date();
      morningDate.setHours(morningHour, morningMinute, 0, 0);
      
      // If time has passed today, schedule for tomorrow
      if (morningDate.getTime() <= Date.now()) {
        morningDate.setDate(morningDate.getDate() + 1);
      }

      await NotificationService.scheduleNotification('morning-routine', morningDate, {
        title: 'Morning Skincare Routine',
        message: 'Time to start your morning skincare routine! Your skin will thank you.',
        channelId: 'routine-reminders',
        priority: 'high',
        sound: 'default',
        vibrate: true,
        actions: [
          {
            id: 'start-routine',
            title: 'Start Now'
          },
          {
            id: 'snooze',
            title: 'Snooze'
          }
        ]
      });

      // Schedule evening routine reminder
      const eveningDate = new Date();
      eveningDate.setHours(eveningHour, eveningMinute, 0, 0);
      
      // If time has passed today, schedule for tomorrow
      if (eveningDate.getTime() <= Date.now()) {
        eveningDate.setDate(eveningDate.getDate() + 1);
      }

      await NotificationService.scheduleNotification('evening-routine', eveningDate, {
        title: 'Evening Skincare Routine',
        message: 'Don\'t forget your evening skincare routine! Perfect way to end the day.',
        channelId: 'routine-reminders',
        priority: 'high',
        sound: 'default',
        vibrate: true,
        actions: [
          {
            id: 'start-routine',
            title: 'Start Now'
          },
          {
            id: 'snooze',
            title: 'Snooze'
          }
        ]
      });

      console.log('Routine reminders scheduled:', morningTime, eveningTime);
    } catch (error) {
      console.error('Error scheduling routine reminders:', error);
    }
  }

  static async scheduleWeeklyProgressReminder(
    dayOfWeek: number, // 0 = Sunday, 1 = Monday, etc.
    time: string,
    enabled: boolean
  ): Promise<void> {
    try {
      // Cancel existing weekly reminder
      await NotificationService.cancelNotification('weekly-progress');

      if (!enabled) {
        return;
      }

      // Parse time
      const [hour, minute] = time.split(':').map(Number);

      // Calculate next occurrence
      const now = new Date();
      const nextReminder = new Date();
      nextReminder.setHours(hour, minute, 0, 0);

      // Set to the specified day of week
      const currentDayOfWeek = now.getDay();
      let daysUntilNext = dayOfWeek - currentDayOfWeek;
      
      if (daysUntilNext <= 0) {
        daysUntilNext += 7; // Next week
      }

      nextReminder.setDate(now.getDate() + daysUntilNext);

      await NotificationService.scheduleNotification('weekly-progress', nextReminder, {
        title: 'Weekly Progress Check',
        message: 'Time to track your skin progress! Take a photo and see how far you\'ve come.',
        channelId: 'progress-updates',
        priority: 'medium',
        sound: 'default',
        vibrate: true,
        actions: [
          {
            id: 'take-photo',
            title: 'Take Photo'
          },
          {
            id: 'view-progress',
            title: 'View Progress'
          }
        ]
      });

      console.log('Weekly progress reminder scheduled:', dayOfWeek, time);
    } catch (error) {
      console.error('Error scheduling weekly progress reminder:', error);
    }
  }

  static showProgressAchievement(
    type: 'streak' | 'milestone' | 'improvement',
    value: number | string
  ): void {
    let title: string;
    let message: string;

    switch (type) {
      case 'streak':
        title = '🔥 Amazing Streak!';
        message = `You\'ve completed your routine for ${value} days in a row!`;
        break;
      case 'milestone':
        title = '🎉 Milestone Reached!';
        message = `Congratulations! You\'ve completed ${value} routines!`;
        break;
      case 'improvement':
        title = '✨ Progress Made!';
        message = `Your skin has shown ${value}% improvement! Keep it up!`;
        break;
    }

    NotificationService.showImmediateNotification({
      title,
      message,
      channelId: 'progress-updates',
      priority: 'high',
      sound: 'default',
      vibrate: true,
      data: { type, value }
    });
  }

  static showCommunityNotification(
    type: 'new_post' | 'like' | 'comment',
    userName: string,
    content?: string
  ): void {
    let title: string;
    let message: string;

    switch (type) {
      case 'new_post':
        title = 'New Post in Community';
        message = `${userName} shared a new post`;
        break;
      case 'like':
        title = 'Your Post Got Liked!';
        message = `${userName} liked your post`;
        break;
      case 'comment':
        title = 'New Comment';
        message = `${userName} commented: ${content?.substring(0, 50)}...`;
        break;
    }

    NotificationService.showImmediateNotification({
      title,
      message,
      channelId: 'community-updates',
      priority: 'medium',
      sound: 'default',
      vibrate: false,
      data: { type, userName, content }
    });
  }

  private static async handleNotificationPress(notification: any): Promise<void> {
    try {
      const { data } = notification;
      
      if (data) {
        // Handle different notification types
        switch (data.type) {
          case 'streak':
          case 'milestone':
          case 'improvement':
            // Navigate to progress screen
            console.log('Navigate to progress screen');
            break;
          case 'new_post':
          case 'like':
          case 'comment':
            // Navigate to community screen
            console.log('Navigate to community screen');
            break;
          default:
            console.log('Navigate to home screen');
        }
      }
    } catch (error) {
      console.error('Error handling notification press:', error);
    }
  }

  private static async handleNotificationAction(notification: any): Promise<void> {
    try {
      const { action, data } = notification;
      
      switch (action) {
        case 'start-routine':
          console.log('Navigate to routine screen');
          break;
        case 'snooze':
          // Schedule notification for 10 minutes later
          const snoozeDate = new Date(Date.now() + 10 * 60 * 1000);
          await NotificationService.scheduleNotification(
            `snooze-${Date.now()}`,
            snoozeDate,
            {
              title: 'Routine Reminder',
              message: 'Time to continue your skincare routine!',
              channelId: 'routine-reminders'
            }
          );
          break;
        case 'take-photo':
          console.log('Navigate to camera screen');
          break;
        case 'view-progress':
          console.log('Navigate to progress screen');
          break;
        default:
          console.log('Unknown action:', action);
      }
    } catch (error) {
      console.error('Error handling notification action:', error);
    }
  }

  private static async saveScheduledNotifications(): Promise<void> {
    try {
      const notifications = Array.from(NotificationService.scheduledNotifications.entries()).map(
        ([id, notification]) => ({
          id,
          date: notification.date.toISOString(),
          config: notification.config
        })
      );

      await AsyncStorage.setItem('scheduled_notifications', JSON.stringify(notifications));
    } catch (error) {
      console.error('Error saving scheduled notifications:', error);
    }
  }

  private static async loadScheduledNotifications(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem('scheduled_notifications');
      
      if (stored) {
        const notifications = JSON.parse(stored);
        
        notifications.forEach((notification: any) => {
          NotificationService.scheduledNotifications.set(notification.id, {
            id: notification.id,
            date: new Date(notification.date),
            config: notification.config
          });
        });
      }
    } catch (error) {
      console.error('Error loading scheduled notifications:', error);
    }
  }

  static async getScheduledNotifications(): Promise<ScheduledNotification[]> {
    return Array.from(NotificationService.scheduledNotifications.values());
  }

  static async clearBadge(): Promise<void> {
    try {
      PushNotification.setApplicationIconBadgeNumber(0);
    } catch (error) {
      console.error('Error clearing badge:', error);
    }
  }

  static async setBadge(count: number): Promise<void> {
    try {
      PushNotification.setApplicationIconBadgeNumber(count);
    } catch (error) {
      console.error('Error setting badge:', error);
    }
  }
}

export default NotificationService;
