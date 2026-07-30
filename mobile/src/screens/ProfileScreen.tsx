import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { AuthService } from '../services/AuthService';
import { WEB_APP_URL } from '../config';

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

const ProfileScreen: React.FC = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(false);
  const [userData, setUserData] = useState<any>(null);

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      setLoading(true);
      const profile = await AuthService.getProfile();

      if (profile) {
        setUserData({
          name: profile.name,
          email: profile.email,
          isPro: profile.isPro,
          memberSince: profile.memberSince || '—',
          routinesCompleted: profile.routinesCount,
          productsScanned: 0,
          skinProfile: {
            type: profile.skinType || 'Not set',
            concerns: profile.concerns,
          },
        });
      } else {
        setUserData({
          name: 'Guest',
          email: '',
          isPro: false,
          memberSince: '—',
          routinesCompleted: 0,
          productsScanned: 0,
          skinProfile: { type: 'Not set', concerns: [] },
        });
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel'
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await AuthService.logout();
            } catch (e) {
              console.error('Logout error:', e);
            }
            navigation.reset({
              index: 0,
              routes: [{ name: 'Login' }]
            });
          }
        }
      ]
    );
  };

  const openWeb = async (path: string) => {
    const url = `${WEB_APP_URL.replace(/\/$/, "")}${path}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) await Linking.openURL(url);
      else Alert.alert("Open in browser", url);
    } catch {
      Alert.alert("Couldn’t open link", url);
    }
  };

  const menuItems = [
    {
      id: '1',
      title: 'Skin Quiz',
      icon: 'face-man',
      color: theme.colors.primary,
      onPress: () => navigation.navigate('Quiz' as never),
    },
    {
      id: '2',
      title: 'Dashboard',
      icon: 'clipboard-list',
      color: theme.colors.secondary,
      onPress: () => navigation.navigate('Dashboard' as never),
    },
    {
      id: '3',
      title: 'Progress Photos',
      icon: 'camera',
      color: theme.colors.accent,
      onPress: () => navigation.navigate('Progress' as never),
    },
    {
      id: '4',
      title: 'Community',
      icon: 'account-group',
      color: theme.colors.primary,
      onPress: () => navigation.navigate('Community' as never),
    },
    {
      id: '5',
      title: 'Expert Q&A',
      icon: 'message-question',
      color: theme.colors.secondary,
      onPress: () => navigation.navigate('Q&A' as never),
    },
    {
      id: '6',
      title: 'Notifications',
      icon: 'bell',
      color: theme.colors.primary,
      onPress: () => navigation.navigate('Notifications' as never),
    },
    {
      id: '7',
      title: 'Help & Support',
      icon: 'help-circle',
      color: theme.colors.textSecondary,
      onPress: () => void openWeb('/blog'),
    },
  ];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Profile</Text>
        <TouchableOpacity onPress={() => void openWeb('/pro')}>
          <Icon name="crown-outline" size={24} color={theme.colors.accent} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* User Info Card */}
        <View style={styles.userCard}>
          <View style={styles.userInfo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {userData?.name?.charAt(0).toUpperCase() || 'U'}
              </Text>
            </View>
            <View style={styles.userDetails}>
              <Text style={styles.userName}>{userData?.name || 'User'}</Text>
              <Text style={styles.userEmail}>{userData?.email || 'user@example.com'}</Text>
              {userData?.isPro && (
                <View style={styles.proBadge}>
                  <Icon name="crown" size={12} color="#FFFFFF" />
                  <Text style={styles.proText}>PRO</Text>
                </View>
              )}
            </View>
          </View>
          
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{userData?.routinesCompleted || 0}</Text>
              <Text style={styles.statLabel}>Routines</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{userData?.productsScanned || 0}</Text>
              <Text style={styles.statLabel}>Scans</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>
                {userData?.skinProfile?.type || 'Unknown'}
              </Text>
              <Text style={styles.statLabel}>Skin Type</Text>
            </View>
          </View>
        </View>

        {/* Skin Profile Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Skin Profile</Text>
          <View style={styles.profileCard}>
            <View style={styles.profileRow}>
              <Text style={styles.profileLabel}>Skin Type</Text>
              <Text style={styles.profileValue}>{userData?.skinProfile?.type || 'Not set'}</Text>
            </View>
            <View style={styles.profileRow}>
              <Text style={styles.profileLabel}>Main Concerns</Text>
              <Text style={styles.profileValue}>
                {userData?.skinProfile?.concerns?.join(', ') || 'Not identified'}
              </Text>
            </View>
            <View style={styles.profileRow}>
              <Text style={styles.profileLabel}>Member Since</Text>
              <Text style={styles.profileValue}>{userData?.memberSince || 'Unknown'}</Text>
            </View>
          </View>
        </View>

        {/* Menu Items */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={styles.menuContainer}>
            {menuItems.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.menuItem}
                onPress={item.onPress}
              >
                <View style={styles.menuLeft}>
                  <Icon name={item.icon} size={24} color={item.color} />
                  <Text style={styles.menuTitle}>{item.title}</Text>
                </View>
                <Icon name="chevron-right" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Pro Upgrade */}
        {!userData?.isPro && (
          <View style={styles.section}>
            <TouchableOpacity
              style={styles.proCard}
              onPress={() => void openWeb('/pro')}
            >
              <View style={styles.proCardContent}>
                <Icon name="crown" size={32} color={theme.colors.accent} />
                <View style={styles.proCardText}>
                  <Text style={styles.proCardTitle}>Upgrade to Pro</Text>
                  <Text style={styles.proCardDescription}>
                    Unlock unlimited scans, progress tracking, and expert advice
                  </Text>
                </View>
              </View>
              <Icon name="chevron-right" size={20} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>
        )}

        {/* Logout */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Icon name="logout" size={24} color={theme.colors.primary} />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* App Version */}
        <View style={styles.footer}>
          <Text style={styles.versionText}>GlowAI v1.0.0</Text>
          <Text style={styles.copyrightText}>© 2024 GlowAI. All rights reserved.</Text>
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
  userCard: {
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
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 20,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginBottom: 8,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.accent,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  proText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 4,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#F2DDD9',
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
  profileCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  profileLabel: {
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
  profileValue: {
    fontSize: 14,
    fontWeight: '500',
    color: theme.colors.text,
  },
  menuContainer: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F2DDD9',
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuTitle: {
    fontSize: 16,
    color: theme.colors.text,
    marginLeft: 12,
  },
  proCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  proCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  proCardText: {
    marginLeft: 12,
    flex: 1,
  },
  proCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 4,
  },
  proCardDescription: {
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
  logoutButton: {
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
  logoutText: {
    fontSize: 16,
    color: theme.colors.primary,
    fontWeight: '600',
    marginLeft: 8,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  versionText: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginBottom: 4,
  },
  copyrightText: {
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
});

export default ProfileScreen;
