import {Firestore} from '@google-cloud/firestore';
import {RoguelikeProfile} from '../../common/roguelike/Profile';

const PROFILES_COLLECTION = 'roguelike_profiles';

export interface IProfileStore {
  loadAll(): Promise<Array<unknown>>;
  loadOne(profileId: string): Promise<unknown | undefined>;
  save(profile: RoguelikeProfile): void;
  delete(profileId: string): void;
  flush(): Promise<void>;
}

/**
 * Firestore-backed profile persistence store.
 * Keeps ProfileManager's synchronous mutation API intact by queuing async
 * write-through operations per profile ID so concurrent updates stay ordered.
 */
export class FirestoreProfileStore implements IProfileStore {
  private readonly db: Firestore;
  private readonly writeQueues: Map<string, Promise<void>> = new Map();

  constructor(options: {projectId?: string; databaseId: string; firestore?: Firestore}) {
    this.db = options.firestore ?? new Firestore({
      projectId: options.projectId,
      databaseId: options.databaseId,
    });
  }

  public async loadAll(): Promise<Array<unknown>> {
    const snapshot = await this.db.collection(PROFILES_COLLECTION).get();
    const results: Array<unknown> = [];
    for (const doc of snapshot.docs) {
      const data = doc.data();
      if (typeof data?.profileJson === 'string') {
        try {
          results.push(JSON.parse(data.profileJson));
        } catch (err) {
          console.error(`Failed to parse Firestore roguelike profile ${doc.id}:`, err);
        }
      }
    }
    return results;
  }

  public async loadOne(profileId: string): Promise<unknown | undefined> {
    const doc = await this.db.collection(PROFILES_COLLECTION).doc(profileId).get();
    if (!doc.exists) {
      return undefined;
    }
    const data = doc.data();
    if (typeof data?.profileJson !== 'string') {
      return undefined;
    }
    try {
      return JSON.parse(data.profileJson);
    } catch (err) {
      console.error(`Failed to parse Firestore roguelike profile ${profileId}:`, err);
      return undefined;
    }
  }

  public save(profile: RoguelikeProfile): void {
    const payload = {
      id: profile.id,
      ownerUid: profile.ownerUid ?? null,
      name: profile.name,
      totalXP: profile.totalXP,
      totalRuns: profile.stats.totalRuns,
      totalWins: profile.stats.totalWins,
      updatedAt: profile.updatedAt,
      profileJson: JSON.stringify(profile),
    };
    this.enqueue(profile.id, async () => {
      await this.db.collection(PROFILES_COLLECTION).doc(profile.id).set(payload);
    });
  }

  public delete(profileId: string): void {
    this.enqueue(profileId, async () => {
      await this.db.collection(PROFILES_COLLECTION).doc(profileId).delete();
    });
  }

  public async flush(): Promise<void> {
    await Promise.all(Array.from(this.writeQueues.values()));
  }

  private enqueue(profileId: string, op: () => Promise<void>): void {
    const prev = this.writeQueues.get(profileId) ?? Promise.resolve();
    const next = prev
      .then(op)
      .catch((err) => {
        console.error(`FirestoreProfileStore write failed for ${profileId}:`, err);
      });
    this.writeQueues.set(profileId, next);
    void next.finally(() => {
      if (this.writeQueues.get(profileId) === next) {
        this.writeQueues.delete(profileId);
      }
    });
  }
}
