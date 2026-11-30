/**
 * Tests for the Firebase game history (bonus task):
 *  - the record that is stored for a finished game
 *  - saving / reading with Firebase set up and not set up
 *  - the History screen (loading, games, empty, not set up, error + retry)
 *  - the game screen saves a finished game exactly once
 * Firebase itself is replaced by __mocks__/firebase.js.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { GameState } from '../src/engine';

const firebase = require('firebase/database');

// ---------- a finished game -----------------------------------------------
function finishedGame(): GameState {
  return {
    phase: 'gameOver',
    players: [
      {
        name: 'Nouman',
        isHuman: true,
        hand: [],
        totalScore: 265,
        roundPoints: 0,
        eliminated: false,
      },
      {
        name: 'Ali',
        isHuman: false,
        hand: [],
        totalScore: 540,
        roundPoints: 0,
        eliminated: true,
      },
      {
        name: 'Sara',
        isHuman: false,
        hand: [],
        totalScore: 512,
        roundPoints: 0,
        eliminated: true,
      },
    ],
    drawPile: [],
    discardPile: [{ id: '5H', rank: '5', suit: 'H' }],
    currentPlayer: 0,
    activeSuit: 'H',
    pending: null,
    roundNumber: 11,
    roundWinner: 0,
    gameWinner: 0,
    eliminatedThisRound: [2],
    message: 'Nouman is out of cards!',
    error: null,
  };
}

const SAMPLE = [
  {
    id: 'a',
    finishedAt: Date.UTC(2026, 10, 28, 9, 5),
    rounds: 11,
    winner: 'Nouman',
    humanWon: true,
    players: [
      { name: 'Nouman', isHuman: true, score: 265, winner: true },
      { name: 'Sara', isHuman: false, score: 512, winner: false },
    ],
  },
  {
    id: 'b',
    finishedAt: Date.UTC(2026, 10, 27, 9, 5),
    rounds: 1,
    winner: 'Nova',
    humanWon: false,
    players: [
      { name: 'Nova', isHuman: false, score: 0, winner: true },
      { name: 'You', isHuman: true, score: 625, winner: false },
    ],
  },
];

// "Is Firebase set up?" – one switch the tests flip (read when used).
const mockConfig = { configured: false };
jest.mock('../src/services/firebaseConfig', () => ({
  firebaseConfig: {
    apiKey: 'k',
    databaseURL: 'https://x.firebaseio.com',
    projectId: 'p',
    appId: 'a',
  },
  get isFirebaseConfigured() {
    return mockConfig.configured;
  },
}));

afterEach(() => {
  jest.restoreAllMocks();
  mockConfig.configured = false;
});

/** history.ts with Firebase set up (or not). */
function loadHistory(
  configured: boolean,
): typeof import('../src/services/history') {
  mockConfig.configured = configured;
  return require('../src/services/history');
}

// ---------- the stored record -----------------------------------------------
describe('buildGameRecord', () => {
  test('winner first, then lowest score; rounds and winner name', () => {
    const { buildGameRecord } = loadHistory(false);
    const r = buildGameRecord(finishedGame());
    expect(r.rounds).toBe(11);
    expect(r.winner).toBe('Nouman');
    expect(r.humanWon).toBe(true);
    expect(r.players).toEqual([
      { name: 'Nouman', isHuman: true, score: 265, winner: true },
      { name: 'Sara', isHuman: false, score: 512, winner: false },
      { name: 'Ali', isHuman: false, score: 540, winner: false },
    ]);
  });
});

describe('toRecords', () => {
  test('database object → list, newest first, broken entries skipped', () => {
    const { toRecords } = loadHistory(false);
    const list = toRecords({
      old: { ...SAMPLE[1], id: undefined },
      new: { ...SAMPLE[0], id: undefined },
      broken: { rounds: 3 },
    });
    expect(list.map(g => g.id)).toEqual(['new', 'old']);
    expect(toRecords(null)).toEqual([]);
  });
});

// ---------- saving and reading ------------------------------------------------
describe('saving and reading', () => {
  test('not set up → save rejects with NotConfiguredError, nothing written', async () => {
    const h = loadHistory(false);
    firebase.push.mockClear();
    await expect(
      h.saveGameRecord(h.buildGameRecord(finishedGame())),
    ).rejects.toBeInstanceOf(h.NotConfiguredError);
    expect(firebase.push).not.toHaveBeenCalled();
  });

  test('set up → pushed to /gameHistory with the server time', async () => {
    const h = loadHistory(true);
    firebase.push.mockClear();
    await h.saveGameRecord(h.buildGameRecord(finishedGame()));
    expect(firebase.push).toHaveBeenCalledTimes(1);
    const [where, data] = firebase.push.mock.calls[0];
    expect(where).toEqual({ path: 'gameHistory' });
    expect(data.finishedAt).toEqual({ '.sv': 'timestamp' });
    expect(data.winner).toBe('Nouman');
    expect(data.id).toBeUndefined();
  });

  test('no answer from Firebase within 10 s → SaveTimeoutError', async () => {
    jest.useFakeTimers();
    const h = loadHistory(true);
    firebase.push.mockReturnValueOnce(new Promise(() => {})); // never answers
    const saving = h.saveGameRecord(h.buildGameRecord(finishedGame()));
    const outcome = saving.then(
      () => null,
      (e: unknown) => e,
    );
    jest.advanceTimersByTime(h.SAVE_TIMEOUT_MS + 1);
    expect(await outcome).toBeInstanceOf(h.SaveTimeoutError);
    jest.useRealTimers();
  });

  test('reading listens to the newest 50 games, newest first', () => {
    const h = loadHistory(true);
    const onData = jest.fn();
    firebase.onValue.mockImplementationOnce(
      (q: unknown, ok: (s: unknown) => void) => {
        ok({ val: () => ({ x: { ...SAMPLE[1] }, y: { ...SAMPLE[0] } }) });
        return firebase.__unsubscribe;
      },
    );
    const stop = h.subscribeToHistory(onData, jest.fn());
    const q = firebase.onValue.mock.calls.at(-1)[0];
    expect(q.constraints).toEqual([
      { orderByChild: 'finishedAt' },
      { limitToLast: 50 },
    ]);
    expect(
      onData.mock.calls[0][0].map((g: { winner: string }) => g.winner),
    ).toEqual(['Nouman', 'Nova']);
    expect(stop).toBe(firebase.__unsubscribe);
  });

  test('reading without set up → onError(NotConfiguredError)', () => {
    const h = loadHistory(false);
    const onError = jest.fn();
    h.subscribeToHistory(jest.fn(), onError);
    expect(onError.mock.calls[0][0]).toBeInstanceOf(h.NotConfiguredError);
  });
});

// ---------- the History screen -------------------------------------------------
describe('History screen', () => {
  const history = require('../src/services/history');
  const HistoryScreen = require('../src/screens/HistoryScreen').default;

  test('shows each game: date, rounds, winner and every score', async () => {
    jest
      .spyOn(history, 'subscribeToHistory')
      .mockImplementation((ok: unknown) => {
        (ok as (g: unknown) => void)(SAMPLE);
        return () => {};
      });
    await render(<HistoryScreen onBack={jest.fn()} />);
    expect(screen.getAllByTestId('history-game')).toHaveLength(2);
    expect(screen.getByText('🏆 Nouman won')).toBeOnTheScreen();
    expect(screen.getByText('Nova won')).toBeOnTheScreen();
    expect(screen.getByText('2 players · 11 rounds')).toBeOnTheScreen();
    expect(screen.getByText('2 players · 1 round')).toBeOnTheScreen();
    expect(screen.getByText('625 pts')).toBeOnTheScreen();
    expect(screen.getByText('Nouman (you)')).toBeOnTheScreen();
    expect(screen.getByText('You')).toBeOnTheScreen(); // not "You (you)"
    expect(screen.getByText('Nova 🤖')).toBeOnTheScreen();
    expect(screen.getByText('games played')).toBeOnTheScreen();
  });

  test('loading, then "No games yet" when the list is empty', async () => {
    let send: (g: unknown[]) => void = () => {};
    jest
      .spyOn(history, 'subscribeToHistory')
      .mockImplementation((ok: unknown) => {
        send = ok as typeof send;
        return () => {};
      });
    await render(<HistoryScreen onBack={jest.fn()} />);
    expect(screen.getByText('Loading past games…')).toBeOnTheScreen();
    await act(() => send([]));
    expect(screen.getByText('No games yet')).toBeOnTheScreen();
  });

  test('Firebase not set up → explains it', async () => {
    jest
      .spyOn(history, 'subscribeToHistory')
      .mockImplementation((_ok: unknown, fail: unknown) => {
        (fail as (e: Error) => void)(new history.NotConfiguredError());
        return () => {};
      });
    await render(<HistoryScreen onBack={jest.fn()} />);
    expect(screen.getByText('History is not set up yet')).toBeOnTheScreen();
  });

  test('connection error → message and "Try again" listens again', async () => {
    const spy = jest
      .spyOn(history, 'subscribeToHistory')
      .mockImplementationOnce((_ok: unknown, fail: unknown) => {
        (fail as (e: Error) => void)(new Error('permission_denied'));
        return () => {};
      })
      .mockImplementationOnce((ok: unknown) => {
        (ok as (g: unknown) => void)(SAMPLE);
        return () => {};
      });
    await render(<HistoryScreen onBack={jest.fn()} />);
    expect(screen.getByText("Couldn't load the history")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Try again'));
    expect(spy).toHaveBeenCalledTimes(2);
    expect(screen.getAllByTestId('history-game')).toHaveLength(2);
  });

  test('Back returns home; listening stops when the screen closes', async () => {
    const stop = jest.fn();
    jest.spyOn(history, 'subscribeToHistory').mockReturnValue(stop);
    const onBack = jest.fn();
    const { unmount } = await render(<HistoryScreen onBack={onBack} />);
    await fireEvent.press(screen.getByText('Back'));
    expect(onBack).toHaveBeenCalled();
    await unmount();
    expect(stop).toHaveBeenCalled();
  });

  test('formatDate gives "28 Nov 2026, hh:mm"', () => {
    const { formatDate } = require('../src/screens/HistoryScreen');
    expect(formatDate(new Date(2026, 10, 28, 14, 5).getTime())).toBe(
      '28 Nov 2026, 14:05',
    );
    expect(formatDate(0)).toBe('Date unknown');
  });
});

// ---------- saving from the game screen ------------------------------------------
describe('game over saves the result', () => {
  const history = require('../src/services/history');
  const game = require('../src/engine/game');
  const GameScreen = require('../src/screens/GameScreen').default;
  const { SafeAreaProvider } = require('react-native-safe-area-context');

  jest.mock(
    'react-native-safe-area-context',
    () => require('react-native-safe-area-context/jest/mock').default,
  );

  async function showGameOver() {
    jest.spyOn(game, 'createGame').mockReturnValueOnce(finishedGame());
    await render(
      <SafeAreaProvider>
        <GameScreen
          setups={[
            { name: 'Nouman', isHuman: true },
            { name: 'Ali', isHuman: false },
            { name: 'Sara', isHuman: false },
          ]}
          onExit={jest.fn()}
        />
      </SafeAreaProvider>,
    );
  }

  test('saved once, and the winner screen says so', async () => {
    const save = jest
      .spyOn(history, 'saveGameRecord')
      .mockResolvedValue(undefined);
    await showGameOver();
    await act(async () => {});
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0][0]).toMatchObject({
      winner: 'Nouman',
      rounds: 11,
    });
    expect(screen.getByText('✓ Saved to game history')).toBeOnTheScreen();
  });

  test("Firebase not set up → winner screen explains it wasn't saved", async () => {
    jest
      .spyOn(history, 'saveGameRecord')
      .mockRejectedValue(new history.NotConfiguredError());
    await showGameOver();
    await act(async () => {});
    expect(
      screen.getByText('Not saved – game history (Firebase) is not set up'),
    ).toBeOnTheScreen();
  });

  test('no connection → says it was not saved', async () => {
    jest
      .spyOn(history, 'saveGameRecord')
      .mockRejectedValue(new history.SaveTimeoutError());
    await showGameOver();
    await act(async () => {});
    expect(
      screen.getByText('No connection – this game was not saved to history'),
    ).toBeOnTheScreen();
  });
});
