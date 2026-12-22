/**
 * Firebase Emulator Suite Security Rules Test Blueprint for CONNECTLY
 *
 * How to run locally once @firebase/rules-unit-testing is installed:
 *   npm i -D @firebase/rules-unit-testing
 *   firebase emulators:exec --only firestore,storage "node tests/rules.emulator.test.mjs"
 *
 * NOTE: Do NOT run against production data. This script requires the local Firebase Emulator Suite.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';

async function main() {
  const {
    initializeTestEnvironment,
    assertFails,
    assertSucceeds,
  } = await import('@firebase/rules-unit-testing');

  const testEnv = await initializeTestEnvironment({
    projectId: 'connectly-rules-test',
    firestore: {
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
    storage: {
      rules: fs.readFileSync('storage.rules', 'utf8'),
    },
  });

  try {
    const alice = testEnv.authenticatedContext('alice', {
      email: 'alice@example.com',
      email_verified: true,
    });
    const bob = testEnv.authenticatedContext('bob', {
      email: 'bob@example.com',
      email_verified: true,
    });
    const unverified = testEnv.authenticatedContext('eve', {
      email: 'eve@example.com',
      email_verified: false,
    });

    // Storage: Alice can upload her own profile photo (JPEG <= 15 MB)
    const aliceAvatarRef = alice.storage().ref('users/alice/profile/avatar_1.jpg');
    await assertSucceeds(
      aliceAvatarRef.put(Buffer.from('fake-jpeg-bytes'), { contentType: 'image/jpeg' }),
    );

    // Storage: Bob CANNOT overwrite or write into Alice's profile folder
    const bobIntoAlice = bob.storage().ref('users/alice/profile/hack.jpg');
    await assertFails(
      bobIntoAlice.put(Buffer.from('bad'), { contentType: 'image/jpeg' }),
    );

    // Storage: Unverified user CANNOT upload
    const eveUpload = unverified.storage().ref('users/eve/profile/avatar.jpg');
    await assertFails(
      eveUpload.put(Buffer.from('bad'), { contentType: 'image/jpeg' }),
    );

    // Storage: Disallowed content type rejected
    const badMime = alice.storage().ref('users/alice/profile/script.html');
    await assertFails(
      badMime.put(Buffer.from('<script/>'), { contentType: 'text/html' }),
    );

    // Firestore: Alice's private profileDetails is strictly owner-only
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc('users/alice/private/profileDetails').set({
        uid: 'alice',
        pronouns: 'she/her',
        city: 'Dhaka',
        country: 'Bangladesh',
        workplaces: [],
        education: [],
        currentCity: 'Dhaka',
        hometown: 'Sylhet',
        placesLived: [],
        hobbies: ['Coding'],
        interests: [],
        favoriteTopics: [],
        favoriteMusic: '',
        favoriteMovies: '',
        favoriteBooks: '',
        favoriteSports: [],
        relationshipStatus: 'prefer_not_to_say',
        fieldVisibility: { relationshipStatus: 'only_me' },
        accentPreset: 'sky',
        schemaVersion: 2,
        updatedAt: new Date(),
      });
    });

    await assertSucceeds(alice.firestore().doc('users/alice/private/profileDetails').get());
    await assertFails(bob.firestore().doc('users/alice/private/profileDetails').get());
    await assertFails(testEnv.unauthenticatedContext().firestore().doc('users/alice/private/profileDetails').get());

    console.log('All CONNECTLY emulator security rules assertions passed.');
    assert.ok(true);
  } finally {
    await testEnv.cleanup();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
