/**
 * questions_check の全ドキュメントを対象に、断定的な表現（最も／必ず／すべて／全て）が
 * q（問題文）または ex（解説）に含まれるかを判定し、hasKeyword / matchedKeywords を
 * 追加するワンオフスクリプト。
 *
 * - 対象コレクションは questions_check のみ。questions_ox には一切触れない。
 * - q / ex / ans / checkFlag / 修正案 / id など既存フィールドは変更しない
 *   （hasKeyword と matchedKeywords のみを追加するフィールド更新）。
 * - Firestore からの読み取りは1回の get() のみ。判定・集計はすべてメモリ上で行う。
 *
 * 既定は --dry-run を付けない限り書き込む（audit_ox.js / migrate_fix_ox_q.js と同じ運用）。
 */

const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

if (!getApps().length) {
  initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: process.env.FIREBASE_PRIVATE_KEY
        ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
        : undefined,
    }),
  });
}

const db = getFirestore();
const BATCH_LIMIT = 500;

const KEYWORDS = ['最も', '必ず', 'すべて', '全て'];

function matchedKeywordsOf(data) {
  const text = String(data.q || '') + '\n' + String(data.ex || '');
  return KEYWORDS.filter(k => text.includes(k));
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');

  const snap = await db.collection('questions_check').get();
  console.log(`questions_check: ${snap.size}件を読み込みました\n`);

  const results = snap.docs.map(doc => ({
    ref: doc.ref,
    id: doc.id,
    matchedKeywords: matchedKeywordsOf(doc.data()),
  }));

  const hasKeywordCount = results.filter(r => r.matchedKeywords.length > 0).length;
  const perKeywordCount = {};
  for (const k of KEYWORDS) {
    perKeywordCount[k] = results.filter(r => r.matchedKeywords.includes(k)).length;
  }

  console.log(`hasKeyword: true  → ${hasKeywordCount}件`);
  console.log(`hasKeyword: false → ${results.length - hasKeywordCount}件\n`);
  console.log('語句ごとの内訳（該当ドキュメント数。複数語句該当は重複カウント）:');
  for (const k of KEYWORDS) {
    console.log(`  ${k}: ${perKeywordCount[k]}件`);
  }

  if (dryRun) {
    console.log('\n--dry-run のため書き込みは行いません。');
    return;
  }

  let written = 0;
  for (let i = 0; i < results.length; i += BATCH_LIMIT) {
    const chunk = results.slice(i, i + BATCH_LIMIT);
    const batch = db.batch();
    chunk.forEach(r => {
      batch.update(r.ref, {
        hasKeyword: r.matchedKeywords.length > 0,
        matchedKeywords: r.matchedKeywords,
      });
    });
    await batch.commit();
    written += chunk.length;
    console.log(`${written} / ${results.length} 件更新済み`);
  }

  console.log(`\n完了: questions_check ${written}件に hasKeyword / matchedKeywords を設定しました`);
}

main().then(() => process.exit(0)).catch(error => {
  console.error('エラー:', error);
  process.exit(1);
});
