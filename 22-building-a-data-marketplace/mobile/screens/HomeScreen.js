import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, ScrollView, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../services/api';
import DatasetCard from '../components/DatasetCard';
import { colors } from '../theme';

export default function HomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [datasets, setDatasets]     = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery]           = useState('');
  const [activeCategory, setActive] = useState(null);
  const [loading, setLoading]       = useState(true);
  const [searching, setSearching]   = useState(false);
  const [isSemantic, setIsSemantic] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const [listRes, catRes] = await Promise.all([
        api.listDatasets(activeCategory ? { category: activeCategory } : {}),
        api.getCategories(),
      ]);
      setDatasets(listRes.datasets);
      setCategories(catRes);
      setIsSemantic(false);
    } catch {
      // silently retry; in production show an error toast
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeCategory]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const doSearch = async () => {
    const q = query.trim();
    if (!q) { loadAll(); return; }
    setSearching(true);
    try {
      const res = await api.search({
        query: q,
        top_k: 20,
        ...(activeCategory ? { category: activeCategory } : {}),
      });
      setDatasets(res.results);
      setIsSemantic(res.semantic);
    } catch {
      /* ignore */
    } finally {
      setSearching(false);
    }
  };

  const clearSearch = () => { setQuery(''); loadAll(); };

  const renderHeader = () => (
    <View>
      {/* Search bar */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search datasets…"
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={doSearch}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={clearSearch}>
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={styles.searchBtn} onPress={doSearch}>
          {searching
            ? <ActivityIndicator size="small" color="#fff" />
            : <Ionicons name="arrow-forward" size={18} color="#fff" />}
        </TouchableOpacity>
      </View>

      {/* Semantic badge */}
      {isSemantic && (
        <View style={styles.aiBadgeRow}>
          <Ionicons name="sparkles" size={13} color={colors.accent} />
          <Text style={styles.aiBadgeText}>AI Semantic Search</Text>
          <Text style={styles.resultCount}>· {datasets.length} results</Text>
        </View>
      )}

      {/* Category chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll} contentContainerStyle={styles.chipRow}>
        <TouchableOpacity
          style={[styles.chip, activeCategory === null && styles.chipActive]}
          onPress={() => { setActive(null); }}
        >
          <Text style={[styles.chipText, activeCategory === null && styles.chipTextActive]}>All</Text>
        </TouchableOpacity>
        {categories.map(({ name, count }) => (
          <TouchableOpacity
            key={name}
            style={[styles.chip, activeCategory === name && styles.chipActive]}
            onPress={() => setActive(name === activeCategory ? null : name)}
          >
            <Text style={[styles.chipText, activeCategory === name && styles.chipTextActive]}>
              {name} <Text style={styles.chipCount}>{count}</Text>
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Text style={styles.sectionLabel}>
        {activeCategory ?? 'All Datasets'}
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={styles.loadingText}>Loading marketplace…</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <FlatList
        data={datasets}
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
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🔍</Text>
            <Text style={styles.emptyTitle}>No datasets found</Text>
            <Text style={styles.emptyText}>Try a different search or category.</Text>
          </View>
        }
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadAll(true)}
            tintColor={colors.accent}
          />
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center:    { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: colors.muted, marginTop: 12, fontSize: 14 },
  list:        { paddingHorizontal: 16, paddingBottom: 24 },

  searchRow: { flexDirection: 'row', gap: 10, marginBottom: 12, paddingTop: 12 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    height: 46,
  },
  searchIcon:  { marginRight: 8 },
  searchInput: { flex: 1, color: colors.text, fontSize: 15 },
  searchBtn: {
    backgroundColor: colors.accent,
    borderRadius: 12,
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },

  aiBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 10 },
  aiBadgeText: { fontSize: 12, color: colors.accent, fontWeight: '600' },
  resultCount: { fontSize: 12, color: colors.muted },

  chipScroll: { marginBottom: 16 },
  chipRow:    { gap: 8, paddingRight: 16 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: 'rgba(108,99,255,0.15)', borderColor: colors.accent },
  chipText:      { fontSize: 13, color: colors.muted },
  chipTextActive: { color: colors.accent, fontWeight: '600' },
  chipCount:     { fontSize: 11 },

  sectionLabel: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: 12 },

  empty:      { alignItems: 'center', paddingTop: 64 },
  emptyIcon:  { fontSize: 40, marginBottom: 12 },
  emptyTitle: { fontSize: 16, color: colors.text, fontWeight: '600', marginBottom: 6 },
  emptyText:  { fontSize: 13, color: colors.muted },
});
