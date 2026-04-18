import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, TextInput, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, fmt } from '../services/api';
import { colors } from '../theme';

export default function DatasetDetailScreen({ route, navigation }) {
  const { datasetId } = route.params;
  const insets = useSafeAreaInsets();

  const [dataset, setDataset]     = useState(null);
  const [loading, setLoading]     = useState(true);
  const [useCase, setUseCase]     = useState('');
  const [summary, setSummary]     = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    api.getDataset(datasetId)
      .then(setDataset)
      .catch(() => Alert.alert('Error', 'Could not load dataset.'))
      .finally(() => setLoading(false));
  }, [datasetId]);

  const getAnalysis = async () => {
    if (!useCase.trim()) return;
    setAnalyzing(true);
    setSummary('');
    try {
      const res = await api.getSummary(datasetId, useCase.trim());
      setSummary(res.summary);
    } catch (e) {
      setSummary(`Error: ${e.message}`);
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (!dataset) return null;

  const d = dataset;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Back button */}
      <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={22} color={colors.text} />
      </TouchableOpacity>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero gradient */}
        <LinearGradient
          colors={['#1a1d27', '#12152a']}
          style={styles.hero}
        >
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>{d.category}</Text>
          </View>
          <Text style={styles.title}>{d.name}</Text>
          <Text style={styles.provider}>by {d.provider}</Text>

          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatValue}>{fmt.price(d.price_per_month)}</Text>
              <Text style={styles.heroStatLabel}>/ month</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatValue}>★ {d.rating}</Text>
              <Text style={styles.heroStatLabel}>{fmt.num(d.downloads)} downloads</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatValue}>{fmt.size(d.size_gb)}</Text>
              <Text style={styles.heroStatLabel}>{d.license}</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          {/* Description */}
          <Text style={styles.sectionTitle}>About</Text>
          <Text style={styles.description}>{d.description}</Text>

          {/* Stats grid */}
          <Text style={styles.sectionTitle}>Specifications</Text>
          <View style={styles.statsGrid}>
            {[
              { label: 'Records', value: fmt.num(d.records) },
              { label: 'Size', value: fmt.size(d.size_gb) },
              { label: 'Formats', value: d.format.join(', ') },
              { label: 'Last Updated', value: fmt.date(d.last_updated) },
              { label: 'License', value: d.license },
              { label: 'Sample', value: d.sample_available ? 'Available' : 'On request' },
            ].map(({ label, value }) => (
              <View key={label} style={styles.statBox}>
                <Text style={styles.statLabel}>{label}</Text>
                <Text style={styles.statValue}>{value}</Text>
              </View>
            ))}
          </View>

          {/* Tags */}
          <Text style={styles.sectionTitle}>Tags</Text>
          <View style={styles.tagsRow}>
            {d.tags.map((t) => (
              <View key={t} style={styles.tag}>
                <Text style={styles.tagText}>{t}</Text>
              </View>
            ))}
          </View>

          {/* AI Analysis */}
          <View style={styles.aiSection}>
            <View style={styles.aiHeader}>
              <Ionicons name="sparkles" size={16} color={colors.accent} />
              <Text style={styles.aiTitle}>AI Use-Case Analysis</Text>
            </View>
            <Text style={styles.aiSubtitle}>
              Describe your project and GPT-4o will explain how this dataset fits.
            </Text>
            <TextInput
              style={styles.aiInput}
              placeholder='e.g. "predicting stock volatility using ML"'
              placeholderTextColor={colors.muted}
              value={useCase}
              onChangeText={setUseCase}
              onSubmitEditing={getAnalysis}
              returnKeyType="done"
              multiline
            />
            <TouchableOpacity
              style={[styles.analyzeBtn, !useCase.trim() && styles.analyzeBtnDisabled]}
              onPress={getAnalysis}
              disabled={!useCase.trim() || analyzing}
            >
              {analyzing
                ? <ActivityIndicator size="small" color="#fff" />
                : <Text style={styles.analyzeBtnText}>Analyze with AI</Text>}
            </TouchableOpacity>

            {(summary || analyzing) && (
              <View style={styles.summaryBox}>
                {analyzing
                  ? <ActivityIndicator color={colors.accent} />
                  : <Text style={styles.summaryText}>{summary}</Text>}
              </View>
            )}
          </View>

          {/* CTA */}
          <TouchableOpacity
            style={styles.ctaBtn}
            onPress={() => Alert.alert('Access Requested', `Your request for "${d.name}" has been sent!`)}
          >
            <Text style={styles.ctaBtnText}>
              {d.sample_available ? 'Access Free Sample' : 'Request Access'}
              {'  '}—{'  '}{fmt.price(d.price_per_month)}/mo
            </Text>
          </TouchableOpacity>

          {d.sample_available && (
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => Alert.alert('Sample', 'Sample download started!')}
            >
              <Text style={styles.outlineBtnText}>Download Free Sample</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center:    { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  backBtn: {
    position: 'absolute',
    top: 56,
    left: 16,
    zIndex: 10,
    backgroundColor: 'rgba(15,17,23,0.7)',
    borderRadius: 20,
    padding: 8,
  },

  scroll: { paddingBottom: 40 },

  hero: { paddingTop: 56, paddingBottom: 28, paddingHorizontal: 20 },
  categoryBadge: { backgroundColor: 'rgba(108,99,255,0.2)', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(108,99,255,0.4)' },
  categoryText: { color: colors.accent, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, lineHeight: 30, marginBottom: 6 },
  provider: { fontSize: 13, color: colors.muted, marginBottom: 20 },

  heroStats: { flexDirection: 'row', alignItems: 'center' },
  heroStat:  { flex: 1, alignItems: 'center' },
  heroStatValue: { fontSize: 16, fontWeight: '700', color: colors.text },
  heroStatLabel: { fontSize: 11, color: colors.muted, marginTop: 2 },
  heroDivider: { width: 1, height: 32, backgroundColor: colors.border },

  body: { padding: 20 },

  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 24, marginBottom: 12 },

  description: { fontSize: 14, color: colors.text, lineHeight: 22 },

  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statBox: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, width: '47%' },
  statLabel: { fontSize: 11, color: colors.muted, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  statValue: { fontSize: 13, fontWeight: '700', color: colors.text },

  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  tagText: { fontSize: 12, color: colors.muted },

  aiSection: { marginTop: 28, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(108,99,255,0.3)', padding: 16 },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 6 },
  aiTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  aiSubtitle: { fontSize: 12, color: colors.muted, marginBottom: 14, lineHeight: 18 },
  aiInput: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, color: colors.text, fontSize: 14, minHeight: 60, textAlignVertical: 'top' },
  analyzeBtn: { backgroundColor: colors.accent, borderRadius: 10, padding: 13, alignItems: 'center', marginTop: 10 },
  analyzeBtnDisabled: { opacity: 0.5 },
  analyzeBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  summaryBox: { marginTop: 14, backgroundColor: colors.surface2, borderRadius: 10, padding: 14, minHeight: 60 },
  summaryText: { color: colors.text, fontSize: 13, lineHeight: 20 },

  ctaBtn: { backgroundColor: colors.accent, borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 28 },
  ctaBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  outlineBtn: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, alignItems: 'center', marginTop: 10 },
  outlineBtnText: { color: colors.text, fontWeight: '600', fontSize: 14 },
});
