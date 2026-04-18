import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { fmt } from '../services/api';
import { colors } from '../theme';

export default function DatasetCard({ dataset: d, onPress, showScore = false }) {
  const categoryColor = CATEGORY_COLORS[d.category] ?? colors.accent;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      {/* Category + score row */}
      <View style={styles.topRow}>
        <View style={[styles.categoryBadge, { backgroundColor: categoryColor + '22' }]}>
          <Text style={[styles.categoryText, { color: categoryColor }]}>{d.category}</Text>
        </View>
        {showScore && d.score != null && (
          <View style={styles.scoreBadge}>
            <Text style={styles.scoreText}>{Math.round(d.score * 100)}% match</Text>
          </View>
        )}
        {d.sample_available && (
          <View style={styles.sampleBadge}>
            <Text style={styles.sampleText}>Sample</Text>
          </View>
        )}
      </View>

      {/* Title */}
      <Text style={styles.title} numberOfLines={2}>{d.name}</Text>

      {/* Description */}
      <Text style={styles.description} numberOfLines={3}>{d.description}</Text>

      {/* Tags */}
      <View style={styles.tagsRow}>
        {d.tags.slice(0, 3).map((t) => (
          <View key={t} style={styles.tag}>
            <Text style={styles.tagText}>{t}</Text>
          </View>
        ))}
        {d.tags.length > 3 && (
          <Text style={styles.moreTags}>+{d.tags.length - 3}</Text>
        )}
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <View>
          <Text style={styles.price}>
            {fmt.price(d.price_per_month)}<Text style={styles.priceSub}>/mo</Text>
          </Text>
        </View>
        <View style={styles.metaRight}>
          <Text style={styles.star}>★</Text>
          <Text style={styles.rating}>{d.rating}</Text>
          <Text style={styles.downloads}> · {fmt.num(d.downloads)} dl</Text>
        </View>
      </View>

      <View style={styles.statRow}>
        <Text style={styles.stat}>{fmt.size(d.size_gb)}</Text>
        <Text style={styles.statDot}>·</Text>
        <Text style={styles.stat}>{fmt.num(d.records)} records</Text>
        <Text style={styles.statDot}>·</Text>
        <Text style={styles.stat}>{d.format.join(', ')}</Text>
      </View>
    </TouchableOpacity>
  );
}

const CATEGORY_COLORS = {
  Finance: '#00d4aa',
  Healthcare: '#ff6b9d',
  'E-Commerce': '#ff9f43',
  Environmental: '#48dbfb',
  'Social Media': '#ff6b6b',
  'Real Estate': '#feca57',
  'Computer Vision': '#a29bfe',
  Logistics: '#fd79a8',
  NLP: '#6c63ff',
  Transportation: '#00b894',
  Energy: '#e17055',
  'Legal & IP': '#81ecec',
  'HR & Workforce': '#74b9ff',
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1a1d27',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2e3248',
    padding: 16,
    marginBottom: 12,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' },
  categoryBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  categoryText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  scoreBadge: { backgroundColor: 'rgba(108,99,255,0.15)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(108,99,255,0.4)' },
  scoreText: { fontSize: 11, color: '#6c63ff', fontWeight: '600' },
  sampleBadge: { backgroundColor: 'rgba(0,212,170,0.15)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  sampleText: { fontSize: 11, color: '#00d4aa', fontWeight: '600' },
  title: { fontSize: 15, fontWeight: '700', color: '#e2e8f0', marginBottom: 8, lineHeight: 22 },
  description: { fontSize: 13, color: '#8892a4', lineHeight: 19, marginBottom: 12 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  tag: { backgroundColor: '#22263a', borderWidth: 1, borderColor: '#2e3248', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  tagText: { fontSize: 11, color: '#8892a4' },
  moreTags: { fontSize: 11, color: '#8892a4', alignSelf: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#2e3248', paddingTop: 12, marginBottom: 8 },
  price: { fontSize: 18, fontWeight: '800', color: '#e2e8f0' },
  priceSub: { fontSize: 12, fontWeight: '400', color: '#8892a4' },
  metaRight: { flexDirection: 'row', alignItems: 'center' },
  star: { color: '#f59e0b', fontSize: 14 },
  rating: { fontSize: 14, color: '#e2e8f0', fontWeight: '600', marginLeft: 3 },
  downloads: { fontSize: 12, color: '#8892a4' },
  statRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  stat: { fontSize: 11, color: '#8892a4' },
  statDot: { fontSize: 11, color: '#2e3248' },
});
