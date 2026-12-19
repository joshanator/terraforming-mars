import {expect} from 'chai';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {ProfileManager} from '../../src/server/roguelike/ProfileManager';
import {IProfileStore} from '../../src/server/roguelike/FirestoreProfileStore';
import {verifyFirebaseIdToken} from '../../src/server/roguelike/FirebaseAuthVerifier';
import {RoguelikeProfile} from '../../src/common/roguelike/Profile';
import {RunXPSummary} from '../../src/common/roguelike/XPReward';

class InMemoryProfileStore implements IProfileStore {
  public readonly docs = new Map<string, string>();
  public saveCalls = 0;
  public deleteCalls = 0;

  public loadAll(): Promise<Array<unknown>> {
    return Promise.resolve(Array.from(this.docs.values()).map((raw) => JSON.parse(raw)));
  }

  public loadOne(profileId: string): Promise<unknown | undefined> {
    const raw = this.docs.get(profileId);
    return Promise.resolve(raw ? JSON.parse(raw) : undefined);
  }

  public save(profile: RoguelikeProfile): void {
    this.saveCalls++;
    this.docs.set(profile.id, JSON.stringify(profile));
  }

  public delete(profileId: string): void {
    this.deleteCalls++;
    this.docs.delete(profileId);
  }

  public flush(): Promise<void> {
    return Promise.resolve();
  }
}

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf-8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function signTestJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject,
): string {
  const h = toBase64Url(JSON.stringify(header));
  const p = toBase64Url(JSON.stringify(payload));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${h}.${p}`);
  signer.end();
  const sig = signer.sign(privateKey);
  return `${h}.${p}.${toBase64Url(sig)}`;
}

describe('Cloud Persistence & Firebase Auth', () => {
  describe('FirebaseAuthVerifier', () => {
    const {publicKey, privateKey} = crypto.generateKeyPairSync('rsa', {modulusLength: 2048});
    const publicPem = publicKey.export({type: 'spki', format: 'pem'}).toString();
    const projectId = 'test-tm-project';
    const now = 1_750_000_000;

    it('accepts a valid RS256 Firebase ID token', async () => {
      const token = signTestJwt(
        {alg: 'RS256', kid: 'key-1'},
        {
          aud: projectId,
          iss: `https://securetoken.google.com/${projectId}`,
          sub: 'uid_abc123',
          email: 'player@example.com',
          name: 'Mars Commander',
          iat: now - 30,
          exp: now + 3600,
        },
        privateKey,
      );

      const user = await verifyFirebaseIdToken(token, {
        projectId,
        publicKeys: {'key-1': publicPem},
        nowSeconds: now,
      });

      expect(user).to.deep.equal({
        uid: 'uid_abc123',
        email: 'player@example.com',
        name: 'Mars Commander',
      });
    });

    it('rejects expired, wrong-audience, and tampered tokens', async () => {
      const expired = signTestJwt(
        {alg: 'RS256', kid: 'key-1'},
        {
          aud: projectId,
          iss: `https://securetoken.google.com/${projectId}`,
          sub: 'uid_abc123',
          iat: now - 7200,
          exp: now - 600,
        },
        privateKey,
      );
      expect(await verifyFirebaseIdToken(expired, {
        projectId,
        publicKeys: {'key-1': publicPem},
        nowSeconds: now,
      })).to.equal(undefined);

      const wrongAud = signTestJwt(
        {alg: 'RS256', kid: 'key-1'},
        {
          aud: 'other-project',
          iss: `https://securetoken.google.com/${projectId}`,
          sub: 'uid_abc123',
          iat: now - 30,
          exp: now + 3600,
        },
        privateKey,
      );
      expect(await verifyFirebaseIdToken(wrongAud, {
        projectId,
        publicKeys: {'key-1': publicPem},
        nowSeconds: now,
      })).to.equal(undefined);

      const valid = signTestJwt(
        {alg: 'RS256', kid: 'key-1'},
        {
          aud: projectId,
          iss: `https://securetoken.google.com/${projectId}`,
          sub: 'uid_abc123',
          iat: now - 30,
          exp: now + 3600,
        },
        privateKey,
      );
      const parts = valid.split('.');
      const forgedPayload = toBase64Url(JSON.stringify({
        aud: projectId,
        iss: `https://securetoken.google.com/${projectId}`,
        sub: 'uid_victim',
        iat: now - 30,
        exp: now + 3600,
      }));
      expect(await verifyFirebaseIdToken(`${parts[0]}.${forgedPayload}.${parts[2]}`, {
        projectId,
        publicKeys: {'key-1': publicPem},
        nowSeconds: now,
      })).to.equal(undefined);
    });
  });

  describe('ProfileManager with IProfileStore & ownership scoping', () => {
    let tempDir: string;

    beforeEach(() => {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-cloud-profiles-'));
    });

    afterEach(() => {
      fs.rmSync(tempDir, {recursive: true, force: true});
    });

    it('persists, reloads, scopes by ownerUid, claims guest profiles, and clears activeRun on run completion', async () => {
      const store = new InMemoryProfileStore();
      const pm1 = new ProfileManager(tempDir, store);
      await pm1.initialize();

      const guest = pm1.createProfile('Guest Runner');
      const alice = pm1.createProfile('Alice Runner', 'uid-alice');
      const bob = pm1.createProfile('Bob Runner', 'uid-bob');

      expect(pm1.getProfilesForOwner(undefined).map((p) => p.id)).to.deep.equal([guest.id]);
      expect(pm1.getProfilesForOwner('uid-alice').map((p) => p.id)).to.deep.equal([alice.id]);
      expect(pm1.getProfilesForOwner('uid-bob').map((p) => p.id)).to.deep.equal([bob.id]);

      // Claim guest profile for Alice; Bob cannot steal Alice's profile
      expect(pm1.claimProfile(alice.id, 'uid-bob')).to.equal(undefined);
      const claimed = pm1.claimProfile(guest.id, 'uid-alice');
      expect(claimed?.ownerUid).to.equal('uid-alice');
      expect(pm1.getProfilesForOwner('uid-alice').map((p) => p.id)).to.have.members([alice.id, guest.id]);

      // Record activeRun and verify reload from backing store preserves it
      pm1.setActiveRun(alice.id, {gameId: 'g123', playerId: 'p456', startedAt: 1000});

      const pm2 = new ProfileManager(tempDir, store);
      await pm2.initialize();
      const reloaded = pm2.getProfile(alice.id);
      expect(reloaded?.ownerUid).to.equal('uid-alice');
      expect(reloaded?.activeRun).to.deep.equal({gameId: 'g123', playerId: 'p456', startedAt: 1000});

      // Completing a run clears activeRun automatically
      const summary: RunXPSummary = {
        profileXP: {
          base: 50,
          winBonus: 50,
          vpBonus: 20,
          globalParamsBonus: 30,
          cardsBonus: 10,
          tilesBonus: 10,
          streakBonus: 0,
          abortedPenalty: false,
          ascensionMultiplier: 1,
          highestAscensionRecordMultiplier: 1,
          upgradeTreeMultiplier: 1,
          total: 170,
        },
        cardsProgressed: [],
        runStats: {
          won: true,
          aborted: false,
          finalVP: 65,
          generations: 13,
          cardsPlayed: 15,
          cardsPlayedList: [],
          tilesPlaced: 8,
          temperaturePercent: 1,
          oxygenPercent: 1,
          oceansPercent: 1,
        },
      };
      pm2.applyRunRewards(alice.id, summary);
      expect(pm2.getProfile(alice.id)?.activeRun).to.equal(undefined);

      expect(pm2.deleteProfile(bob.id)).to.equal(true);
      expect(store.docs.has(bob.id)).to.equal(false);
    });
  });
});
