/**
 * HistoryScreen.tsx
 * Past games from the Firebase Realtime Database: date, rounds, winner and
 * every player's final score. Updates live while the screen is open.
 * Shows clear messages while loading, when there are no games yet, when
 * Firebase isn't set up, and when the database can't be reached.
 */
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AppButton from '../components/AppButton';
import {
  GameRecord,
  NotConfiguredError,
  subscribeToHistory,
} from '../services/history';
import { colors, font, radius, spacing } from '../theme';

interface Props {
  onBack: () => void;
}

type Status = 'loading' | 'ready' | 'notConfigured' | 'error';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** "28 Nov 2026, 14:05" (built by hand so it looks the same on every phone). */
export function formatDate(ms: number): string {
  if (!ms) return 'Date unknown';
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${two(
    d.getHours(),
  )}:${two(d.getMinutes())}`;
}

export default function HistoryScreen({ onBack }: Props) {
  const [games, setGames] = useState<GameRecord[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [errorText, setErrorText] = useState('');
  const [attempt, setAttempt] = useState(0); // bump to retry

  useEffect(() => {
    setStatus('loading');
    const stop = subscribeToHistory(
      list => {
        setGames(list);
        setStatus('ready');
      },
      error => {
        if (error instanceof NotConfiguredError) {
          setStatus('notConfigured');
        } else {
          setErrorText(error.message);
          setStatus('error');
        }
      },
    );
    return stop; // stop listening when the screen closes
  }, [attempt]);

  const humanWins = games.filter(g => g.humanWon).length;

  const renderGame = ({ item }: { item: GameRecord }) => (
    <View style={styles.card} testID="history-game">
      <View style={styles.cardTop}>
        <Text style={styles.date}>{formatDate(item.finishedAt)}</Text>
        <Text style={styles.meta}>
          {item.players.length} players · {item.rounds}{' '}
          {item.rounds === 1 ? 'round' : 'rounds'}
        </Text>
      </View>
      <Text style={[styles.result, item.humanWon && styles.resultWin]}>
        {item.humanWon ? `🏆 ${item.winner} won` : `${item.winner} won`}
      </Text>
      {item.players.map((p, i) => (
        <View key={i} style={styles.playerRow}>
          <Text style={styles.place}>{i + 1}</Text>
          <Text
            style={[styles.playerName, p.winner && styles.winnerName]}
            numberOfLines={1}
          >
            {p.name}
            {p.isHuman ? (p.name === 'You' ? '' : ' (you)') : ' 🤖'}
          </Text>
          <Text style={[styles.playerScore, p.score >= 502 && styles.out]}>
            {p.score} pts
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Game history</Text>
        <AppButton
          title="Back"
          size="small"
          variant="secondary"
          onPress={onBack}
        />
      </View>

      {status === 'loading' && (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} size="large" />
          <Text style={styles.info}>Loading past games…</Text>
        </View>
      )}

      {status === 'notConfigured' && (
        <View style={styles.center}>
          <Text style={styles.bigIcon}>🔌</Text>
          <Text style={styles.infoTitle}>History is not set up yet</Text>
          <Text style={styles.info}>
            Add your Firebase project's settings to
            src/services/firebaseConfig.ts to save and see past games.
          </Text>
        </View>
      )}

      {status === 'error' && (
        <View style={styles.center}>
          <Text style={styles.bigIcon}>📡</Text>
          <Text style={styles.infoTitle}>Couldn't load the history</Text>
          <Text style={styles.info}>
            Check your internet connection and try again.
          </Text>
          {errorText ? <Text style={styles.small}>{errorText}</Text> : null}
          <AppButton
            title="Try again"
            onPress={() => setAttempt(a => a + 1)}
            style={styles.retry}
          />
        </View>
      )}

      {status === 'ready' && (
        <FlatList
          data={games}
          keyExtractor={(g, i) => g.id ?? String(i)}
          renderItem={renderGame}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            games.length ? (
              <View style={styles.stats}>
                <View style={styles.stat}>
                  <Text style={styles.statValue}>{games.length}</Text>
                  <Text style={styles.statLabel}>games played</Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statValue}>{humanWins}</Text>
                  <Text style={styles.statLabel}>won by a human</Text>
                </View>
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.bigIcon}>🃏</Text>
              <Text style={styles.infoTitle}>No games yet</Text>
              <Text style={styles.info}>
                Play a game to the end – it will appear here.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingTop: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  title: { color: colors.text, fontSize: font.heading, fontWeight: '900' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  bigIcon: { fontSize: 48, marginBottom: spacing.md },
  infoTitle: {
    color: colors.text,
    fontSize: font.title,
    fontWeight: '800',
    textAlign: 'center',
  },
  info: {
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  small: {
    color: colors.textMuted,
    fontSize: font.small,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  retry: { marginTop: spacing.lg, alignSelf: 'stretch' },
  list: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  stats: { flexDirection: 'row', marginBottom: spacing.md },
  stat: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.md,
    marginRight: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statValue: {
    color: colors.accent,
    fontSize: font.heading,
    fontWeight: '900',
  },
  statLabel: { color: colors.textMuted, fontSize: font.small },
  card: {
    padding: spacing.md,
    marginBottom: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  date: { color: colors.text, fontWeight: '700' },
  meta: { color: colors.textMuted, fontSize: font.small },
  result: {
    color: colors.text,
    fontSize: font.title,
    fontWeight: '900',
    marginVertical: spacing.sm,
  },
  resultWin: { color: colors.accent },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  place: { color: colors.accent, fontWeight: '900', width: 22 },
  playerName: { color: colors.text, flex: 1 },
  winnerName: { fontWeight: '900' },
  playerScore: { color: colors.text, fontWeight: '800' },
  out: { color: colors.danger },
});
