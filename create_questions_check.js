const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

// questions_ox の各問題をレビュー用に転記した questions_check コレクションを作成する
// ワンオフスクリプト。checkFlag（レビュー済みか）と 修正案（修正が必要な場合のメモ）を
// 追加し、目視レビューの作業台帳として使う。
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

async function main() {
  const dryRun = process.argv.includes('--dry-run');

  const snap = await db.collection('questions_ox').get();
  console.log(`questions_ox: ${snap.size}件\n`);

  const docs = snap.docs.map(doc => {
    const data = doc.data();
    return {
      id: doc.id,
      q: data.q || '',
      ex: data.ex || '',
      ans: data.ans || '',
    };
  });

  if (dryRun) {
    console.log(`--dry-run のため書き込みは行いません。questions_check 作成対象: ${docs.length}件`);
    return;
  }

  let written = 0;
  for (let i = 0; i < docs.length; i += BATCH_LIMIT) {
    const chunk = docs.slice(i, i + BATCH_LIMIT);
    const batch = db.batch();
    chunk.forEach(d => {
      batch.set(db.collection('questions_check').doc(d.id), {
        id: d.id,
        q: d.q,
        ex: d.ex,
        ans: d.ans,
        checkFlag: false,
        修正案: '',
        createdAt: new Date(),
      });
    });
    await batch.commit();
    written += chunk.length;
    console.log(`${written} / ${docs.length} 件作成済み`);
  }

  console.log(`\n完了: questions_check を ${written}件 作成しました`);
}

main().then(() => process.exit(0)).catch(error => {
  console.error('エラー:', error);
  process.exit(1);
});
