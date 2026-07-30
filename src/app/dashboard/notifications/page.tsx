"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Bell, Clock, Mail, Calendar, CheckCircle, AlertCircle } from "lucide-react";

interface NotificationPreferences {
  id: string;
  user_id: string;
  am_reminder_enabled: boolean;
  am_reminder_time: string;
  pm_reminder_enabled: boolean;
  pm_reminder_time: string;
  timezone: string;
  weekly_reports_enabled: boolean;
  weekly_report_day: string;
  weekly_report_time: string;
  pro_reminders_enabled: boolean;
  community_notifications_enabled: boolean;
  email_notifications_enabled: boolean;
  created_at: string;
  updated_at: string;
}

const timezones = [
  'Asia/Kolkata',
  'Asia/Mumbai',
  'Asia/Delhi',
  'Asia/Bangalore',
  'Asia/Chennai',
  'UTC',
];

const daysOfWeek = [
  'Sunday',
  'Monday', 
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const timeSlots = Array.from({ length: 24 }, (_, i) => {
  const hour = i.toString().padStart(2, '0');
  return `${hour}:00`;
});

export default function NotificationsPage() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<boolean | string>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      fetchPreferences();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const fetchPreferences = async () => {
    try {
      const response = await fetch('/api/user/notifications/preferences');
      if (response.ok) {
        const data = await response.json();
        setPreferences(data.preferences);
      } else {
        // Create default preferences if none exist
        const defaultPrefs = await createDefaultPreferences();
        setPreferences(defaultPrefs);
      }
    } catch (error) {
      console.error('Error fetching preferences:', error);
      setError('Failed to load notification preferences');
    } finally {
      setLoading(false);
    }
  };

  const createDefaultPreferences = async (): Promise<NotificationPreferences> => {
    const defaultPrefs: Partial<NotificationPreferences> = {
      am_reminder_enabled: true,
      am_reminder_time: '08:00',
      pm_reminder_enabled: true,
      pm_reminder_time: '20:00',
      timezone: 'Asia/Kolkata',
      weekly_reports_enabled: true,
      weekly_report_day: 'Sunday',
      weekly_report_time: '18:00',
      pro_reminders_enabled: true,
      community_notifications_enabled: true,
      email_notifications_enabled: true,
    };

    const response = await fetch('/api/user/notifications/preferences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(defaultPrefs),
    });

    if (response.ok) {
      const data = await response.json();
      return data.preferences;
    }

    throw new Error('Failed to create default preferences');
  };

  const updatePreference = (field: keyof NotificationPreferences, value: NotificationPreferences[typeof field]) => {
    if (preferences) {
      setPreferences({
        ...preferences,
        [field]: value,
      });
    }
  };

  const savePreferences = async () => {
    if (!preferences) return;

    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const response = await fetch('/api/user/notifications/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(preferences),
      });

      if (!response.ok) {
        throw new Error('Failed to save preferences');
      }

      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (error) {
      setError('Failed to save preferences. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const testReminder = async (type: 'AM' | 'PM') => {
    if (!preferences || !user) return;

    try {
      const response = await fetch('/api/user/notifications/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });

      if (response.ok) {
        setSuccess('Test reminder sent successfully!');
        setTimeout(() => setSuccess(false), 3000);
      } else {
        throw new Error('Failed to send test reminder');
      }
    } catch (error) {
      setError('Failed to send test reminder');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-rose rounded-full mx-auto mb-4" />
          <p className="text-muted">Loading notification preferences…</p>
        </div>
      </div>
    );
  }

  if (!user || !preferences) {
    return null;
  }

  return (
    <div className="min-h-screen bg-cream">
      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="font-display text-4xl text-charcoal mb-2">
            Notification Preferences
          </h1>
          <p className="text-muted">
            Customize when and how you receive skincare routine reminders and updates.
          </p>
        </div>

        {/* Success/Error Messages */}
        {success && (
          <div className="bg-sage-light border border-sage/40 rounded-card p-4 mb-6">
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-5 h-5 text-sage" />
              <span className="text-sage">{success}</span>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-rose-light border border-rose/40 rounded-card p-4 mb-6">
            <div className="flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 text-rose" />
              <span className="text-rose-dark">{error}</span>
            </div>
          </div>
        )}

        <div className="space-y-8">
          {/* Routine Reminders */}
          <div className="bg-white rounded-card border border-rose-light p-6">
            <div className="flex items-center space-x-2 mb-6">
              <Clock className="w-5 h-5 text-rose" />
              <h2 className="font-display text-xl text-charcoal">Routine Reminders</h2>
            </div>

            <div className="space-y-6">
              {/* AM Reminder */}
              <div className="border-l-4 border-sage pl-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-medium text-charcoal">Morning Routine</h3>
                    <p className="text-sm text-muted">Get reminded to start your day with proper skincare</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferences.am_reminder_enabled}
                      onChange={(e) => updatePreference('am_reminder_enabled', e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-rose/40 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-inverse after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-inverse after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose"></div>
                  </label>
                </div>

                {preferences.am_reminder_enabled && (
                  <div className="flex items-center space-x-4">
                    <div>
                      <label className="block text-sm text-muted mb-1">Time</label>
                      <select
                        value={preferences.am_reminder_time}
                        onChange={(e) => updatePreference('am_reminder_time', e.target.value)}
                        className="px-3 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose/40 text-charcoal"
                      >
                        {timeSlots.map(time => (
                          <option key={time} value={time}>{time}</option>
                        ))}
                      </select>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => testReminder('AM')}
                    >
                      Test
                    </Button>
                  </div>
                )}
              </div>

              {/* PM Reminder */}
              <div className="border-l-4 border-rose pl-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-medium text-charcoal">Evening Routine</h3>
                    <p className="text-sm text-muted">End your day with a relaxing skincare routine</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferences.pm_reminder_enabled}
                      onChange={(e) => updatePreference('pm_reminder_enabled', e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-rose/40 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-inverse after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-inverse after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose"></div>
                  </label>
                </div>

                {preferences.pm_reminder_enabled && (
                  <div className="flex items-center space-x-4">
                    <div>
                      <label className="block text-sm text-muted mb-1">Time</label>
                      <select
                        value={preferences.pm_reminder_time}
                        onChange={(e) => updatePreference('pm_reminder_time', e.target.value)}
                        className="px-3 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose/40 text-charcoal"
                      >
                        {timeSlots.map(time => (
                          <option key={time} value={time}>{time}</option>
                        ))}
                      </select>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => testReminder('PM')}
                    >
                      Test
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* General Settings */}
          <div className="bg-white rounded-card border border-rose-light p-6">
            <div className="flex items-center space-x-2 mb-6">
              <Bell className="w-5 h-5 text-rose" />
              <h2 className="font-display text-xl text-charcoal">General Settings</h2>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-charcoal mb-2">Timezone</label>
                <select
                  value={preferences.timezone}
                  onChange={(e) => updatePreference('timezone', e.target.value)}
                  className="w-full px-4 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose/40 text-charcoal"
                >
                  {timezones.map(tz => (
                    <option key={tz} value={tz}>{tz}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-3">
                <label className="flex items-center justify-between">
                  <div>
                    <span className="font-medium text-charcoal">Weekly Progress Reports</span>
                    <p className="text-sm text-muted">Get a summary of your weekly skincare progress</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={preferences.weekly_reports_enabled}
                    onChange={(e) => updatePreference('weekly_reports_enabled', e.target.checked)}
                    className="w-4 h-4 accent-rose focus:ring-rose/40 rounded"
                  />
                </label>

                {preferences.weekly_reports_enabled && (
                  <div className="flex items-center space-x-4 ml-4">
                    <div>
                      <label className="block text-sm text-muted mb-1">Day</label>
                      <select
                        value={preferences.weekly_report_day}
                        onChange={(e) => updatePreference('weekly_report_day', e.target.value)}
                        className="px-3 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose/40 text-charcoal"
                      >
                        {daysOfWeek.map(day => (
                          <option key={day} value={day}>{day}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-muted mb-1">Time</label>
                      <select
                        value={preferences.weekly_report_time}
                        onChange={(e) => updatePreference('weekly_report_time', e.target.value)}
                        className="px-3 py-2 border border-rose-light rounded-xl focus:outline-none focus:ring-2 focus:ring-rose/40 text-charcoal"
                      >
                        {timeSlots.map(time => (
                          <option key={time} value={time}>{time}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <label className="flex items-center justify-between">
                <div>
                  <span className="font-medium text-charcoal">Email Notifications</span>
                  <p className="text-sm text-muted">Receive notifications via email</p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.email_notifications_enabled}
                  onChange={(e) => updatePreference('email_notifications_enabled', e.target.checked)}
                  className="w-4 h-4 accent-rose focus:ring-rose/40 rounded"
                />
              </label>

              <label className="flex items-center justify-between">
                <div>
                  <span className="font-medium text-charcoal">Community Notifications</span>
                  <p className="text-sm text-muted">Get updates from the GlowAI community</p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.community_notifications_enabled}
                  onChange={(e) => updatePreference('community_notifications_enabled', e.target.checked)}
                  className="w-4 h-4 accent-rose focus:ring-rose/40 rounded"
                />
              </label>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-center">
            <Button
              onClick={savePreferences}
              disabled={saving}
              size="lg"
              className="px-8"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
