const { db, FieldValue } = require('../lib/db');

// questions_check（create_questions_check.js が questions_ox から作成したレビュー用作業台帳）
// を目視レビューするための一覧取得／更新API。
//   GET  /api/questions-check            … 全件取得
//   GET  /api/questions-check?unchecked=1 … 未チェック（checkFlag !== true）のみ取得
//   PUT  /api/questions-check?id=X       … { checkFlag?, note? } を更新
const LIST_LIMIT = 2000;

function serialize(doc) {
  const d = doc.data();
  return {
    id: doc.id,
    q: d.q || '',
    ex: d.ex || '',
    ans: d.ans,
    checkFlag: !!d.checkFlag,
    note: d['修正案'] || '',
  };
}

async function handleList(req, res) {
  const snapshot = await db.collection('questions_check').limit(LIST_LIMIT).get();
  let items = snapshot.docs.map(serialize);
  if (req.query.unchecked !== undefined) {
    items = items.filter(item => !item.checkFlag);
  }
  return res.status(200).json({ items });
}

async function handleUpdate(req, res, id) {
  const body = req.body || {};
  const updates = {};

  if (body.checkFlag !== undefined) updates.checkFlag = !!body.checkFlag;
  if (body.note !== undefined) updates['修正案'] = String(body.note);
  updates.updatedAt = FieldValue.serverTimestamp();

  const ref = db.collection('questions_check').doc(id);
  const snap = await ref.get();
  if (!snap.exists) return res.status(404).json({ error: '対象の問題が見つかりません' });

  await ref.update(updates);
  return res.status(200).json({ ok: true, id });
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const { id } = req.query;

    if (req.method === 'GET') return await handleList(req, res);
    if (req.method === 'PUT') {
      if (!id) return res.status(400).json({ error: 'id は必須です' });
      return await handleUpdate(req, res, id);
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
