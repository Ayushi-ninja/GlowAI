import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { AuthService } from '../services/AuthService';

const { width } = Dimensions.get('window');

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

interface FeatureCard {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  screen: string;
}

interface QuickAction {
  id: string;
  title: string;
  icon: string;
  color: string;
  action: () => void;
}

const HomeScreen: React.FC = () => {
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
          skinProfile: {
            type: profile.skinType || 'Not set',
            concerns: profile.concerns.length ? profile.concerns : [],
          },
          lastQuiz: profile.lastQuizAt || 'Never',
        });
      } else {
        setUserData({
          name: 'Guest',
          skinProfile: { type: 'Not set', concerns: [] },
          lastQuiz: 'Never',
        });
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      setUserData({
        name: 'User',
        skinProfile: { type: 'Not set', concerns: [] },
        lastQuiz: 'Never',
      });
    } finally {
      setLoading(false);
    }
  };

  const features: FeatureCard[] = [
    {
      id: '1',
      title: 'Skin Quiz',
      description: 'Get personalized skincare routine with AI',
      icon: 'face-man',
      color: theme.colors.primary,
      screen: 'Quiz'
    },
    {
      id: '2',
      title: 'Product Scanner',
      description: 'Scan ingredients and get instant analysis',
      icon: 'barcode-scan',
      color: theme.colors.secondary,
      screen: 'Scanner'
    },
    {
      id: '3',
      title: 'Progress Tracker',
      description: 'Track your skin improvement over time',
      icon: 'chart-line',
      color: theme.colors.accent,
      screen: 'Progress'
    },
    {
      id: '4',
      title: 'Expert Q&A',
      description: 'Get advice from dermatologists',
      icon: 'doctor',
      color: '#8B4E45',
      screen: 'Q&A'
    }
  ];

  const quickActions: QuickAction[] = [
    {
      id: '1',
      title: 'Daily Routine',
      icon: 'calendar-check',
      color: theme.colors.primary,
      action: () => navigation.navigate('Dashboard')
    },
    {
      id: '2',
      title: 'Scan Product',
      icon: 'camera',
      color: theme.colors.secondary,
      action: () => navigation.navigate('Scanner')
    },
    {
      id: '3',
      title: 'View Progress',
      icon: 'trending-up',
      color: theme.colors.accent,
      action: () => navigation.navigate('Progress')
    },
    {
      id: '4',
      title: 'Community',
      icon: 'account-group',
      color: '#7A9E87',
      action: () => navigation.navigate('Community')
    }
  ];

  const handleFeaturePress = (screen: string) => {
    navigation.navigate(screen);
  };

  const renderFeatureCard = (feature: FeatureCard) => (
    <TouchableOpacity
      key={feature.id}
      style={styles.featureCard}
      onPress={() => handleFeaturePress(feature.screen)}
      activeOpacity={0.8}
    >
      <LinearGradient
        colors={[feature.color, `${feature.color}CC`]}
        style={styles.featureGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <Icon name={feature.icon} size={32} color="#FFFFFF" />
      </LinearGradient>
      <Text style={styles.featureTitle}>{feature.title}</Text>
      <Text style={styles.featureDescription}>{feature.description}</Text>
    </TouchableOpacity>
  );

  const renderQuickAction = (action: QuickAction) => (
    <TouchableOpacity
      key={action.id}
      style={[styles.quickActionCard, { backgroundColor: action.color }]}
      onPress={action.action}
      activeOpacity={0.8}
    >
      <Icon name={action.icon} size={24} color="#FFFFFF" />
      <Text style={styles.quickActionText}>{action.title}</Text>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello, {userData?.name || 'User'}!</Text>
          <Text style={styles.subtitle}>Ready for your skincare journey?</Text>
        </View>
        <TouchableOpacity style={styles.notificationBell}>
          <Icon name="bell" size={24} color={theme.colors.text} />
          <View style={styles.notificationDot} />
        </TouchableOpacity>
      </View>

      {/* Skin Profile Summary */}
      <View style={styles.profileCard}>
        <View style={styles.profileHeader}>
          <Icon name="face-woman" size={24} color={theme.colors.primary} />
          <Text style={styles.profileTitle}>Your Skin Profile</Text>
        </View>
        <View style={styles.profileContent}>
          <View style={styles.profileItem}>
            <Text style={styles.profileLabel}>Skin Type</Text>
            <Text style={styles.profileValue}>{userData?.skinProfile?.type || 'Not set'}</Text>
          </View>
          <View style={styles.profileItem}>
            <Text style={styles.profileLabel}>Main Concerns</Text>
            <Text style={styles.profileValue}>
              {userData?.skinProfile?.concerns?.join(', ') || 'Not identified'}
            </Text>
          </View>
          <View style={styles.profileItem}>
            <Text style={styles.profileLabel}>Last Quiz</Text>
            <Text style={styles.profileValue}>{userData?.lastQuiz || 'Never'}</Text>
          </View>
        </View>
        <TouchableOpacity 
          style={styles.updateButton}
          onPress={() => navigation.navigate('Quiz')}
        >
          <Text style={styles.updateButtonText}>Update Profile</Text>
        </TouchableOpacity>
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActionsGrid}>
          {quickActions.map(renderQuickAction)}
        </View>
      </View>

      {/* Features */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Discover Features</Text>
        <View style={styles.featuresGrid}>
          {features.map(renderFeatureCard)}
        </View>
      </View>

      {/* Daily Tip */}
      <View style={styles.tipCard}>
        <LinearGradient
          colors={[theme.colors.primary, '#8B4E45']}
          style={styles.tipGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Icon name="lightbulb" size={24} color="#FFFFFF" />
          <Text style={styles.tipTitle}>Daily Tip</Text>
          <Text style={styles.tipText}>
            Always apply sunscreen with SPF 50+ even on cloudy days. UV rays can damage your skin year-round!
          </Text>
        </LinearGradient>
      </View>
    </ScrollView>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  greeting: {
    fontSize: 24,
    fontWeight: 'bold',
    color: theme.colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginTop: 4,
  },
  notificationBell: {
    position: 'relative',
  },
  notificationDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF0000',
  },
  profileCard: {
    backgroundColor: theme.colors.surface,
    marginHorizontal: 20,
    marginVertical: 16,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  profileTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.colors.text,
    marginLeft: 8,
  },
  profileContent: {
    marginBottom: 16,
  },
  profileItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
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
  updateButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  updateButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    marginHorizontal: 20,
    marginVertical: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 16,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickActionCard: {
    width: (width - 48) / 2 - 8,
    height: 80,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  featureCard: {
    width: (width - 48) / 2 - 8,
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  featureGradient: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 8,
  },
  featureDescription: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    lineHeight: 16,
  },
  tipCard: {
    marginHorizontal: 20,
    marginVertical: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  tipGradient: {
    padding: 20,
    alignItems: 'center',
  },
  tipTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 12,
    marginBottom: 8,
  },
  tipText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    lineHeight: 20,
  },
});

export default HomeScreen;
