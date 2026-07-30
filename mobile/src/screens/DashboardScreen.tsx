import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';

const COMPLETION_KEY = 'glowai_routine_completions';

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

interface Routine {
  id: string;
  name: string;
  time: string;
  completed: boolean;
  steps: string[];
}

interface ProgressData {
  streak: number;
  totalDays: number;
  completionRate: number;
}

const DashboardScreen: React.FC = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(true);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [progressData, setProgressData] = useState<ProgressData | null>(null);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      const completionsRaw = await AsyncStorage.getItem(COMPLETION_KEY);
      const completions: Record<string, boolean> = completionsRaw
        ? JSON.parse(completionsRaw)
        : {};

      if (!user) {
        setRoutines([]);
        setProgressData({ streak: 0, totalDays: 0, completionRate: 0 });
        return;
      }

      let { data: rows, error } = await supabase
        .from('routines')
        .select('*')
        .eq('user_id', user.id)
        .order('generated_at', { ascending: false })
        .limit(1);

      if (error) {
        const fallback = await supabase
          .from('routines')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1);
        rows = fallback.data;
      }

      const latest = rows?.[0];
      if (!latest) {
        setRoutines([]);
        setProgressData({ streak: 0, totalDays: 0, completionRate: 0 });
        return;
      }

      const amSteps = (latest.am_steps || latest.am_routine || []).map(
        (s: any) => s.step_name || s.name || 'Step'
      );
      const pmSteps = (latest.pm_steps || latest.pm_routine || []).map(
        (s: any) => s.step_name || s.name || 'Step'
      );

      const mapped: Routine[] = [];
      if (amSteps.length) {
        mapped.push({
          id: `${latest.id}-am`,
          name: 'Morning Routine',
          time: '7:00 AM',
          completed: !!completions[`${latest.id}-am`],
          steps: amSteps,
        });
      }
      if (pmSteps.length) {
        mapped.push({
          id: `${latest.id}-pm`,
          name: 'Evening Routine',
          time: '9:00 PM',
          completed: !!completions[`${latest.id}-pm`],
          steps: pmSteps,
        });
      }

      setRoutines(mapped);

      const done = mapped.filter((r) => r.completed).length;
      const completionRate = mapped.length
        ? Math.round((done / mapped.length) * 100)
        : 0;
      const streakRaw = await AsyncStorage.getItem('glowai_routine_streak');
      setProgressData({
        streak: streakRaw ? Number(streakRaw) || 0 : done > 0 ? 1 : 0,
        totalDays: mapped.length,
        completionRate,
      });
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRoutineComplete = async (routineId: string) => {
    const next = routines.map((routine) =>
      routine.id === routineId
        ? { ...routine, completed: !routine.completed }
        : routine
    );
    setRoutines(next);

    const map: Record<string, boolean> = {};
    next.forEach((r) => {
      map[r.id] = r.completed;
    });
    await AsyncStorage.setItem(COMPLETION_KEY, JSON.stringify(map));

    const done = next.filter((r) => r.completed).length;
    const completionRate = next.length
      ? Math.round((done / next.length) * 100)
      : 0;
    if (done === next.length && next.length > 0) {
      const streakRaw = await AsyncStorage.getItem('glowai_routine_streak');
      const streak = (Number(streakRaw) || 0) + 1;
      await AsyncStorage.setItem('glowai_routine_streak', String(streak));
      setProgressData({
        streak,
        totalDays: next.length,
        completionRate,
      });
    } else {
      setProgressData((prev) =>
        prev
          ? { ...prev, completionRate }
          : { streak: 0, totalDays: next.length, completionRate }
      );
    }
  };

  const renderRoutineCard = (routine: Routine) => (
    <View key={routine.id} style={styles.routineCard}>
      <View style={styles.routineHeader}>
        <View>
          <Text style={styles.routineTitle}>{routine.name}</Text>
          <Text style={styles.routineTime}>{routine.time}</Text>
        </View>
        <TouchableOpacity
          style={[
            styles.completeButton,
            routine.completed && styles.completedButton
          ]}
          onPress={() => handleRoutineComplete(routine.id)}
        >
          <Icon 
            name={routine.completed ? 'check' : 'clock'} 
            size={20} 
            color={routine.completed ? '#FFFFFF' : theme.colors.primary} 
          />
        </TouchableOpacity>
      </View>
      
      <View style={styles.stepsContainer}>
        {routine.steps.map((step, index) => (
          <View key={index} style={styles.stepItem}>
            <View style={[
              styles.stepDot,
              routine.completed && styles.completedStepDot
            ]} />
            <Text style={[
              styles.stepText,
              routine.completed && styles.completedStepText
            ]}>
              {step}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );

  const renderProgressCard = () => (
    <View style={styles.progressCard}>
      <Text style={styles.progressTitle}>Your Progress</Text>
      
      <View style={styles.progressStats}>
        <View style={styles.progressStat}>
          <Text style={styles.progressNumber}>{progressData?.streak || 0}</Text>
          <Text style={styles.progressLabel}>Day Streak</Text>
        </View>
        
        <View style={styles.progressStat}>
          <Text style={styles.progressNumber}>{progressData?.completionRate || 0}%</Text>
          <Text style={styles.progressLabel}>Completion</Text>
        </View>
        
        <View style={styles.progressStat}>
          <Text style={styles.progressNumber}>{progressData?.totalDays || 0}</Text>
          <Text style={styles.progressLabel}>Total Days</Text>
        </View>
      </View>
      
      <TouchableOpacity 
        style={styles.viewProgressButton}
        onPress={() => navigation.navigate('Progress')}
      >
        <Text style={styles.viewProgressText}>View Detailed Progress</Text>
        <Icon name="chevron-right" size={16} color={theme.colors.primary} />
      </TouchableOpacity>
    </View>
  );

  const renderQuickActions = () => (
    <View style={styles.quickActions}>
      <TouchableOpacity 
        style={styles.quickAction}
        onPress={() => navigation.navigate('Scanner')}
      >
        <Icon name="barcode-scan" size={24} color={theme.colors.primary} />
        <Text style={styles.quickActionText}>Scan Product</Text>
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={styles.quickAction}
        onPress={() => navigation.navigate('Quiz')}
      >
        <Icon name="face-man" size={24} color={theme.colors.secondary} />
        <Text style={styles.quickActionText}>Retake Quiz</Text>
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={styles.quickAction}
        onPress={() => navigation.navigate('Camera')}
      >
        <Icon name="camera" size={24} color={theme.colors.accent} />
        <Text style={styles.quickActionText}>Take Photo</Text>
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={styles.quickAction}
        onPress={() => navigation.navigate('Community')}
      >
        <Icon name="account-group" size={24} color={theme.colors.primary} />
        <Text style={styles.quickActionText}>Community</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Dashboard</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Notifications')}>
          <Icon name="bell" size={24} color={theme.colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        {/* Welcome Message */}
        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeText}>Welcome back!</Text>
          <Text style={styles.welcomeSubtext}>
            Ready to continue your skincare journey?
          </Text>
        </View>

        {/* Today's Routines */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Today's Routines</Text>
          {routines.map(renderRoutineCard)}
        </View>

        {/* Progress Overview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Progress Overview</Text>
          {renderProgressCard()}
        </View>

        {/* Quick Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          {renderQuickActions()}
        </View>

        {/* Recent Activity */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Activity</Text>
          <View style={styles.activityCard}>
            <View style={styles.activityItem}>
              <Icon name="check-circle" size={20} color={theme.colors.secondary} />
              <View style={styles.activityContent}>
                <Text style={styles.activityTitle}>Completed Morning Routine</Text>
                <Text style={styles.activityTime}>2 hours ago</Text>
              </View>
            </View>
            
            <View style={styles.activityItem}>
              <Icon name="barcode-scan" size={20} color={theme.colors.primary} />
              <View style={styles.activityContent}>
                <Text style={styles.activityTitle}>Scanned Vitamin C Serum</Text>
                <Text style={styles.activityTime}>Yesterday</Text>
              </View>
            </View>
            
            <View style={styles.activityItem}>
              <Icon name="camera" size={20} color={theme.colors.accent} />
              <View style={styles.activityContent}>
                <Text style={styles.activityTitle}>Added Progress Photo</Text>
                <Text style={styles.activityTime}>2 days ago</Text>
              </View>
            </View>
          </View>
        </View>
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
    padding: 20,
  },
  welcomeCard: {
    backgroundColor: theme.colors.primary,
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  welcomeText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  welcomeSubtext: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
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
  routineCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  routineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  routineTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.text,
  },
  routineTime: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  completeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  completedButton: {
    backgroundColor: theme.colors.secondary,
  },
  stepsContainer: {
    gap: 8,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F2DDD9',
    marginRight: 12,
  },
  completedStepDot: {
    backgroundColor: theme.colors.secondary,
  },
  stepText: {
    fontSize: 14,
    color: theme.colors.text,
  },
  completedStepText: {
    color: theme.colors.textSecondary,
    textDecorationLineThrough: 'line-through',
  },
  progressCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  progressTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 16,
  },
  progressStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  progressStat: {
    alignItems: 'center',
  },
  progressNumber: {
    fontSize: 24,
    fontWeight: '600',
    color: theme.colors.primary,
    marginBottom: 4,
  },
  progressLabel: {
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
  viewProgressButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  viewProgressText: {
    fontSize: 14,
    color: theme.colors.primary,
    fontWeight: '500',
    marginRight: 8,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  quickAction: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickActionText: {
    fontSize: 12,
    color: theme.colors.text,
    marginTop: 8,
    textAlign: 'center',
  },
  activityCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  activityContent: {
    marginLeft: 12,
    flex: 1,
  },
  activityTitle: {
    fontSize: 14,
    color: theme.colors.text,
    marginBottom: 2,
  },
  activityTime: {
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
});

export default DashboardScreen;
