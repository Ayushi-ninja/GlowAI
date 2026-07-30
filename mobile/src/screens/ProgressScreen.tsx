import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  RefreshControl,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { api } from '../services/api';

const theme = {
  colors: {
    primary: '#C9847A',
    secondary: '#7A9E87',
    accent: '#B8935A',
    background: '#FAF7F2',
    surface: '#FFFFFF',
    text: '#2C2420',
    textSecondary: '#8C8078',
  },
};

type ProgressPhoto = {
  id: string;
  photo_url?: string;
  week_number?: number;
  analysis_result?: {
    overall_score?: number;
    hydration_score?: number;
    texture_score?: number;
    is_simulated?: boolean;
  };
  captured_at?: string;
  created_at?: string;
};

const ProgressScreen: React.FC = ({ navigation }: any) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);

  const loadPhotos = useCallback(async () => {
    try {
      setError(null);
      const res = await api.get('/api/user/progress/photos');
      setPhotos(res.data?.photos || []);
    } catch (e: any) {
      const status = e?.response?.status;
      if (status === 401) {
        setError('Sign in to view progress photos.');
      } else if (status === 403) {
        setError('Glow Pro is required for progress photo tracking.');
      } else {
        setError('Could not load progress photos.');
      }
      setPhotos([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  const latest = photos[0];
  const analysis = latest?.analysis_result;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadPhotos();
          }}
          tintColor={theme.colors.primary}
        />
      }
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Icon name="chevron-left" size={24} color={theme.colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Skin Progress</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator size="large" color={theme.colors.primary} />
        ) : error ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Progress Photos</Text>
            <Text style={styles.cardText}>{error}</Text>
            <TouchableOpacity style={styles.button} onPress={() => navigation.navigate('Camera')}>
              <Text style={styles.buttonText}>Open Camera</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Latest analysis</Text>
              {analysis ? (
                <>
                  <Text style={styles.score}>
                    Overall {analysis.overall_score ?? '—'}/100
                  </Text>
                  <Text style={styles.cardText}>
                    Hydration {analysis.hydration_score ?? '—'} · Texture{' '}
                    {analysis.texture_score ?? '—'}
                  </Text>
                  {analysis.is_simulated && (
                    <Text style={styles.disclaimer}>
                      Heuristic scores from photo lighting/detail — not a medical diagnosis.
                    </Text>
                  )}
                </>
              ) : (
                <Text style={styles.cardText}>
                  Upload a progress photo to see hydration and texture estimates.
                </Text>
              )}
              <TouchableOpacity
                style={styles.button}
                onPress={() => navigation.navigate('Camera')}
              >
                <Text style={styles.buttonText}>Add Photo</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Photo history</Text>
              {photos.length === 0 ? (
                <Text style={styles.cardText}>No photos yet.</Text>
              ) : (
                photos.map((photo) => (
                  <View key={photo.id} style={styles.photoRow}>
                    {photo.photo_url ? (
                      <Image source={{ uri: photo.photo_url }} style={styles.thumb} />
                    ) : (
                      <View style={[styles.thumb, styles.thumbPlaceholder]}>
                        <Icon name="image" size={20} color={theme.colors.textSecondary} />
                      </View>
                    )}
                    <View style={styles.photoMeta}>
                      <Text style={styles.photoTitle}>
                        Week {photo.week_number ?? '—'}
                      </Text>
                      <Text style={styles.cardText}>
                        Score {photo.analysis_result?.overall_score ?? 'pending'}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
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
  card: {
    backgroundColor: theme.colors.surface,
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.colors.text,
    marginBottom: 8,
  },
  cardText: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginBottom: 8,
  },
  score: {
    fontSize: 28,
    fontWeight: '700',
    color: theme.colors.primary,
    marginBottom: 4,
  },
  disclaimer: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontStyle: 'italic',
    marginBottom: 12,
  },
  button: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: '#F2DDD9',
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoMeta: {
    marginLeft: 12,
    flex: 1,
  },
  photoTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: theme.colors.text,
  },
});

export default ProgressScreen;
