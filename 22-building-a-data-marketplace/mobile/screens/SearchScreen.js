import React, { useState } from 'react';
import {
  View, Text, TextInput, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../services/api';
import DatasetCard from '../components/DatasetCard';
import { colors } from '../theme';

const SUGGESTIONS = [
  'stock prices for algorithmic trading',
  'satellite imagery for deforestation',
  'training a speech recognition model',
  'predict customer churn for SaaS',
  'energy grid demand forecasting',
  'NLP text corpus multilingual',
];

export default function SearchScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [query, setQuery]       = useState('');
  const [results, setResults]   = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [isSemantic, setSemantic] = useState(false);
  const [recommendation, setRec] = useState('');

  const doSearch = async (q = query) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    Keyboard.dismiss();
    setLoading(true);
    setSearched(true);
    setRec('');

    try {
      const [searchRes, recRes] = await Promise.allSettled([
        api.search({ query: trimmed, top_k: 20 }),
        api.recommend(trimmed),
      ]);

      if (searchRes.status === 'fulfilled') {
        setResults(searchRes.value.results);
        setSemantic(searchRes.value.semantic);
      }
      if (recRes.status === 'fulfilled') {
        setRec(recRes.value.recommendation);
      }
    } finally {
      setLoading(false);
    }
  };

  const renderHeader = () => (
    <View>
      {/* AI Recommendation card */}
      {recommendation ? (
        <View style={styles.recCard}>
          <View style={styles.recHeader}>
            <Ionicons name="sparkles" size={14} color={colors.accent} />
            <Text style={styles.recTitle}>AI Recommendation</Text>
          </View>
          <Text style={styles.recText}>{recommendation}</Text>
        </View>
      ) : null}

      <Text style={styles.resultsLabel}>
        {isSemantic ? '⚡ Semantic' : '🔠 Keyword'} · {results.length} results for "{query}"
      </Text>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Search bar */}
      <View style={styles.header}>
        <Text style={styles.pageTitle}>AI Search</Text>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={colors.muted} style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Describe what you need…"
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => doSearch()}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => { setQuery(''); setResults([]); setSearched(false); }}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity style={styles.searchBtn} onPress={() => doSearch()}>
            {loading
              ? <ActivityIndicator size="small" color="#fff" />
              : <Ionicons name="arrow-forward" size={18} color="#fff" />}
          </TouchableOpacity>
        </View>
      </View>

      {/* Suggestions or results */}
      {!searched ? (
        <View style={styles.suggestionsContainer}>
          <Text style={styles.suggestionsTitle}>Try these searches</Text>
          {SUGGESTIONS.map((s) => (
            <TouchableOpacity key={s} style={styles.suggestion} onPress={() => doSearch(s)}>
              <Ionicons name="trending-up-outline" size={16} color={colors.muted} />
              <Text style={styles.suggestionText}>{s}</Text>
              <Ionicons name="arrow-forward-outline" size={14} color={colors.border} />
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(d) => d.id}
          renderItem={({ item }) => (
            <DatasetCard
              dataset={item}
              showScore={isSemantic}
              onPress={() => navigation.navigate('DatasetDetail', { datasetId: item.id })}
            />
          )}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={
            loading ? null : (
              <View style={styles.empty}>
                <Text style={styles.emptyIcon}>🔍</Text>
                <Text style={styles.emptyTitle}>No results</Text>
                <Text style={styles.emptyText}>Try rephrasing your query.</Text>
              </View>
            )
          }
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header:    { paddingHorizontal: 16, paddingBottom: 12 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: colors.text, marginBottom: 12, paddingTop: 8 },

  searchRow: { flexDirection: 'row', gap: 10 },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, height: 46 },
  searchInput: { flex: 1, color: colors.text, fontSize: 15 },
  searchBtn: { backgroundColor: colors.accent, borderRadius: 12, width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },

  suggestionsContainer: { paddingHorizontal: 16, paddingTop: 8 },
  suggestionsTitle: { fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 12 },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  suggestionText: { flex: 1, color: colors.text, fontSize: 14 },

  recCard: { backgroundColor: 'rgba(108,99,255,0.08)', borderWidth: 1, borderColor: 'rgba(108,99,255,0.25)', borderRadius: 12, padding: 14, marginBottom: 16 },
  recHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  recTitle: { fontSize: 13, fontWeight: '700', color: colors.accent },
  recText: { fontSize: 13, color: colors.text, lineHeight: 20 },

  resultsLabel: { fontSize: 13, color: colors.muted, marginBottom: 12 },

  list:  { paddingHorizontal: 16, paddingBottom: 24 },
  empty: { alignItems: 'center', paddingTop: 64 },
  emptyIcon:  { fontSize: 36, marginBottom: 12 },
  emptyTitle: { fontSize: 16, color: colors.text, fontWeight: '600', marginBottom: 6 },
  emptyText:  { fontSize: 13, color: colors.muted },
});
