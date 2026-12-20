import {Firestore} from '@google-cloud/firestore';
import {GameIdLedger, IDatabase} from './IDatabase';
import {IGame, Score} from '../IGame';
import {GameOptions} from '../game/GameOptions';
import {GameId, isGameId, ParticipantId} from '../../common/Types';
import {SerializedGame} from '../SerializedGame';
import {Session, SessionId} from '../auth/Session';
import {toID} from '../../common/utils/utils';

const GAMES_COLLECTION = 'tm_games';
const HISTORY_SUBCOLLECTION = 'history';
const RESULTS_COLLECTION = 'tm_results';
const SESSIONS_COLLECTION = 'tm_sessions';

function formatSaveId(saveId: number): string {
  return saveId.toString().padStart(8, '0');
}

/**
 * Firestore-backed IDatabase implementation so active games and sessions persist
 * cleanly across Cloud Run scale-to-zero cold starts and multi-device resumes.
 */
export class FirestoreDatabase implements IDatabase {
  private readonly db: Firestore;
  private readonly databaseId: string;

  constructor(options?: {projectId?: string; databaseId?: string; firestore?: Firestore}) {
    const databaseId = options?.databaseId ?? process.env.FIRESTORE_DATABASE_ID ?? '(default)';
    this.databaseId = databaseId;
    this.db = options?.firestore ?? new Firestore({
      projectId: options?.projectId ?? process.env.GOOGLE_CLOUD_PROJECT ?? process.env.FIREBASE_PROJECT_ID,
      databaseId,
      preferRest: true,
    });
  }

  public async initialize(): Promise<void> {
    console.log(`Starting Firestore database (${this.databaseId})`);
    // Lightweight connectivity check that succeeds even on an empty database.
    await this.db.collection(GAMES_COLLECTION).limit(1).get();
  }

  public async saveGame(game: IGame): Promise<void> {
    const serialized = game.serialize();
    const saveId = serialized.lastSaveId;
    const gameJson = JSON.stringify(serialized);
    const participantIds: Array<ParticipantId> = serialized.players.map(toID);
    if (serialized.spectatorId) {
      participantIds.push(serialized.spectatorId);
    }

    const gameRef = this.db.collection(GAMES_COLLECTION).doc(serialized.id);
    const historyRef = gameRef.collection(HISTORY_SUBCOLLECTION).doc(formatSaveId(saveId));

    const batch = this.db.batch();
    batch.set(gameRef, {
      gameId: serialized.id,
      lastSaveId: saveId,
      players: serialized.players.length,
      participantIds,
      finished: false,
      updatedAt: Date.now(),
      gameJson,
    }, {merge: true});
    batch.set(historyRef, {
      saveId,
      gameJson,
      savedAt: Date.now(),
    });
    await batch.commit();
    game.lastSaveId++;
  }

  public async getGame(gameId: GameId): Promise<SerializedGame> {
    const doc = await this.db.collection(GAMES_COLLECTION).doc(gameId).get();
    if (!doc.exists) {
      throw new Error(`Game ${gameId} not found`);
    }
    const data = doc.data();
    if (typeof data?.gameJson !== 'string') {
      throw new Error(`Game ${gameId} missing serialized payload`);
    }
    return JSON.parse(data.gameJson) as SerializedGame;
  }

  public async getGameId(participantId: ParticipantId): Promise<GameId> {
    const snap = await this.db
      .collection(GAMES_COLLECTION)
      .where('participantIds', 'array-contains', participantId)
      .limit(1)
      .get();
    if (snap.empty) {
      throw new Error(`participant id ${participantId} not found`);
    }
    const id = snap.docs[0].id;
    if (!isGameId(id)) {
      throw new Error(`Invalid game id stored in Firestore: ${id}`);
    }
    return id;
  }

  public async getSaveIds(gameId: GameId): Promise<Array<number>> {
    const snap = await this.db
      .collection(GAMES_COLLECTION)
      .doc(gameId)
      .collection(HISTORY_SUBCOLLECTION)
      .select('saveId')
      .get();
    const ids: Array<number> = [];
    for (const doc of snap.docs) {
      const saveId = doc.data()?.saveId;
      if (typeof saveId === 'number') {
        ids.push(saveId);
      }
    }
    ids.sort((a, b) => a - b);
    return ids;
  }

  public async getGameVersion(gameId: GameId, saveId: number): Promise<SerializedGame> {
    const doc = await this.db
      .collection(GAMES_COLLECTION)
      .doc(gameId)
      .collection(HISTORY_SUBCOLLECTION)
      .doc(formatSaveId(saveId))
      .get();
    if (!doc.exists) {
      throw new Error(`Game ${gameId} not found at save_id ${saveId}`);
    }
    const data = doc.data();
    if (typeof data?.gameJson !== 'string') {
      throw new Error(`Game ${gameId} save ${saveId} missing payload`);
    }
    return JSON.parse(data.gameJson) as SerializedGame;
  }

  public async getGameIds(): Promise<Array<GameId>> {
    const snap = await this.db.collection(GAMES_COLLECTION).select('updatedAt').get();
    const rows = snap.docs
      .filter((doc) => isGameId(doc.id))
      .map((doc) => ({
        id: doc.id as GameId,
        updatedAt: typeof doc.data()?.updatedAt === 'number' ? doc.data().updatedAt as number : 0,
      }));
    rows.sort((a, b) => b.updatedAt - a.updatedAt);
    return rows.map((r) => r.id);
  }

  public async getPlayerCount(gameId: GameId): Promise<number> {
    const doc = await this.db.collection(GAMES_COLLECTION).doc(gameId).get();
    if (!doc.exists) {
      throw new Error(`${gameId} not found`);
    }
    const players = doc.data()?.players;
    if (typeof players === 'number') {
      return players;
    }
    const serialized = await this.getGame(gameId);
    return serialized.players.length;
  }

  public saveGameResults(
    gameId: GameId,
    players: number,
    generations: number,
    gameOptions: GameOptions,
    scores: Array<Score>,
  ): void {
    void this.db.collection(RESULTS_COLLECTION).doc(gameId).set({
      gameId,
      players,
      generations,
      gameOptionsJson: JSON.stringify(gameOptions),
      scoresJson: JSON.stringify(scores),
      completedAt: Date.now(),
    }).catch((err) => {
      console.error(`Failed to save game results for ${gameId}:`, err);
    });
  }

  public async deleteGameNbrSaves(gameId: GameId, rollbackCount: number): Promise<void> {
    if (rollbackCount <= 0) {
      return;
    }
    const saveIds = await this.getSaveIds(gameId);
    const toDelete = saveIds.slice(-rollbackCount);
    const remaining = saveIds.slice(0, Math.max(0, saveIds.length - rollbackCount));
    const gameRef = this.db.collection(GAMES_COLLECTION).doc(gameId);

    const batch = this.db.batch();
    for (const id of toDelete) {
      batch.delete(gameRef.collection(HISTORY_SUBCOLLECTION).doc(formatSaveId(id)));
    }
    await batch.commit();

    if (remaining.length > 0) {
      const latestSaveId = remaining[remaining.length - 1];
      const latest = await this.getGameVersion(gameId, latestSaveId);
      await gameRef.set({
        lastSaveId: latestSaveId,
        gameJson: JSON.stringify(latest),
        updatedAt: Date.now(),
      }, {merge: true});
    }
  }

  public async markFinished(gameId: GameId): Promise<void> {
    await this.db.collection(GAMES_COLLECTION).doc(gameId).set({
      finished: true,
      finishedAt: Date.now(),
    }, {merge: true});
  }

  public purgeUnfinishedGames(_maxGameDays?: string): Promise<Array<GameId>> {
    return Promise.resolve([]);
  }

  public async compressCompletedGames(_maxGameDays?: string): Promise<void> {
    // Keep initial and latest save on finished games to minimize storage.
    const snap = await this.db
      .collection(GAMES_COLLECTION)
      .where('finished', '==', true)
      .limit(20)
      .get();
    for (const doc of snap.docs) {
      const gameId = doc.id as GameId;
      const saveIds = await this.getSaveIds(gameId);
      if (saveIds.length <= 2) {
        continue;
      }
      const middle = saveIds.slice(1, -1);
      const historyCol = doc.ref.collection(HISTORY_SUBCOLLECTION);
      for (let i = 0; i < middle.length; i += 400) {
        const chunk = middle.slice(i, i + 400);
        const batch = this.db.batch();
        for (const id of chunk) {
          batch.delete(historyCol.doc(formatSaveId(id)));
        }
        await batch.commit();
      }
    }
  }

  public stats(): Promise<{[key: string]: string | number}> {
    return Promise.resolve({
      type: 'Firestore',
      database: this.databaseId,
    });
  }

  public async storeParticipants(entry: GameIdLedger): Promise<void> {
    await this.db.collection(GAMES_COLLECTION).doc(entry.gameId).set({
      gameId: entry.gameId,
      participantIds: entry.participantIds,
    }, {merge: true});
  }

  public async getParticipants(): Promise<Array<GameIdLedger>> {
    const snap = await this.db
      .collection(GAMES_COLLECTION)
      .select('participantIds')
      .get();
    const results: Array<GameIdLedger> = [];
    for (const doc of snap.docs) {
      if (!isGameId(doc.id)) {
        continue;
      }
      const participantIds = doc.data()?.participantIds;
      if (Array.isArray(participantIds)) {
        results.push({gameId: doc.id, participantIds: participantIds as Array<ParticipantId>});
      }
    }
    return results;
  }

  public async createSession(session: Session): Promise<void> {
    await this.db.collection(SESSIONS_COLLECTION).doc(session.id).set({
      id: session.id,
      expirationTimeMillis: session.expirationTimeMillis,
      sessionJson: JSON.stringify(session),
    });
  }

  public async deleteSession(sessionId: SessionId): Promise<void> {
    await this.db.collection(SESSIONS_COLLECTION).doc(sessionId).delete();
  }

  public async getSessions(): Promise<Array<Session>> {
    const now = Date.now();
    const snap = await this.db
      .collection(SESSIONS_COLLECTION)
      .where('expirationTimeMillis', '>', now)
      .get();
    const sessions: Array<Session> = [];
    for (const doc of snap.docs) {
      const raw = doc.data()?.sessionJson;
      if (typeof raw === 'string') {
        try {
          sessions.push(JSON.parse(raw) as Session);
        } catch (err) {
          console.error(`Failed to parse session ${doc.id}:`, err);
        }
      }
    }
    return sessions;
  }

  public async deleteExpiredSessions(): Promise<number> {
    const now = Date.now();
    const snap = await this.db
      .collection(SESSIONS_COLLECTION)
      .where('expirationTimeMillis', '<=', now)
      .limit(400)
      .get();
    if (snap.empty) {
      return 0;
    }
    const batch = this.db.batch();
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
    return snap.size;
  }
}
