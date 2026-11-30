/**
 * history.ts
 * Game score history in the Firebase Realtime Database.
 *
 * Every finished game is stored once under /gameHistory/<auto id>:
 *   {
 *     finishedAt: 1764318300000,          // server time (ms)
 *     rounds: 6,
 *     winner: "Nouman",
 *     humanWon: true,
 *     players: [ { name, isHuman, score, winner }, … ]   // best first
 *   }
 * The History screen listens to the newest 50 games and updates live.
 */
import {
  limitToLast,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  serverTimestamp,
} from 'firebase/database';
import { GameState } from '../engine';
import { getDb } from './firebase';

export const HISTORY_PATH = 'gameHistory';
export const HISTORY_LIMIT = 50;
/** A save that takes longer than this is reported as "no connection". */
export const SAVE_TIMEOUT_MS = 10000;

export interface PlayerResult {
  name: string;
  isHuman: boolean;
  score: number;
  winner: boolean;
}

export interface GameRecord {
  id?: string;
  finishedAt: number;
  rounds: number;
  winner: string;
  humanWon: boolean;
  players: PlayerResult[];
}

/** Turn a finished game into the record we store (winner first, then lowest score). */
export function buildGameRecord(state: GameState): GameRecord {
  const winnerIndex = state.gameWinner;
  const players = state.players
    .map((p, i) => ({
      name: p.name,
      isHuman: p.isHuman,
      score: p.totalScore,
      winner: i === winnerIndex,
    }))
    .sort((a, b) => (a.winner ? -1 : b.winner ? 1 : a.score - b.score));
  const winner = winnerIndex !== null ? state.players[winnerIndex] : null;
  return {
    finishedAt: Date.now(),
    rounds: state.roundNumber,
    winner: winner?.name ?? '',
    humanWon: !!winner?.isHuman,
    players,
  };
}

/** What the game-over screen shows about saving. */
export type SaveStatus =
  | 'saving'
  | 'saved'
  | 'offline'
  | 'notConfigured'
  | 'error';

export class NotConfiguredError extends Error {
  constructor() {
    super('Firebase is not set up yet.');
    this.name = 'NotConfiguredError';
  }
}
export class SaveTimeoutError extends Error {
  constructor() {
    super('No connection to Firebase.');
    this.name = 'SaveTimeoutError';
  }
}

/** Save one finished game. Rejects if Firebase isn't set up or doesn't answer. */
export async function saveGameRecord(record: GameRecord): Promise<void> {
  const db = getDb();
  if (!db) throw new NotConfiguredError();
  const data: Omit<GameRecord, 'id'> & { id?: string } = { ...record };
  delete data.id; // the database creates the id
  const write = push(ref(db, HISTORY_PATH), {
    ...data,
    finishedAt: serverTimestamp(), // the server's clock, not the phone's
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SaveTimeoutError()), SAVE_TIMEOUT_MS);
  });
  try {
    await Promise.race([write, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Turn the database snapshot value into a list, newest game first. */
export function toRecords(value: unknown): GameRecord[] {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value as Record<string, Omit<GameRecord, 'id'>>)
    .filter(([, r]) => r && Array.isArray(r.players))
    .map(([id, r]) => ({ ...r, id }))
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
}

/**
 * Listen to the newest games. Calls onData with the list now and after every
 * change. Returns a function that stops listening.
 */
export function subscribeToHistory(
  onData: (games: GameRecord[]) => void,
  onError: (error: Error) => void,
): () => void {
  const db = getDb();
  if (!db) {
    onError(new NotConfiguredError());
    return () => {};
  }
  const newest = query(
    ref(db, HISTORY_PATH),
    orderByChild('finishedAt'),
    limitToLast(HISTORY_LIMIT),
  );
  return onValue(
    newest,
    snapshot => onData(toRecords(snapshot.val())),
    error => onError(error),
  );
}
