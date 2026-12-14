// 実行: npm test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../summarizer.js');

const MAIL = `営業部の皆様

お疲れ様です。総務部の佐藤です。

来月から始まる新しい勤怠管理システムの導入について、ご案内いたします。
現在使用している紙の出勤簿は、11月30日をもって廃止となります。12月1日からは、社内ポータルの「勤怠管理」メニューから、出勤・退勤の打刻を行っていただくことになります。
導入にあたり、11月20日（水）15時から第2会議室で説明会を開催いたします。説明会に参加できない方は、後日配布する操作マニュアルをご確認ください。
また、各自のアカウント情報は11月18日までにメールでお送りしますので、受け取り後に初回ログインとパスワード変更を必ず行ってください。
ご不明な点がございましたら、総務部までお気軽にお問い合わせください。
よろしくお願いいたします。`;

const QUOTE = '先日ご依頼いただいた見積書の件ですが、仕様変更に伴い金額を再計算いたしました。変更後の金額は税込み128万円です。前回のお見積りから12万円の増額となります。主な理由は、追加機能の開発工数が増えたためです。内容をご確認のうえ、12月20日までにご回答いただけますと幸いです。';

test('要約は上限の字数を超えない', () => {
  for (const t of [MAIL, QUOTE]) for (const n of [20, 30, 70, 100, 200, 500]) {
    const r = S.summarize(t, n, []);
    assert.ok(r.length > 0);
    assert.ok(S.length(r) <= n, `${n}字: ${S.length(r)}字 ${r}`);
  }
});

test('あいさつ文は要約に入らない', () => {
  const r = S.summarize(MAIL, 200, []);
  assert.ok(!r.includes('お疲れ様です'));
  assert.ok(!r.includes('よろしくお願い'));
});

test('省略しない語句は字数内なら残る', () => {
  assert.ok(S.summarize(QUOTE, 70, ['12万円']).includes('12万円'));
  assert.ok(S.summarize(MAIL, 70, ['説明会']).includes('説明会'));
});

test('メール件名', () => {
  assert.strictEqual(S.subject(MAIL), '【ご案内】勤怠管理システムの導入（11月20日）');
  assert.strictEqual(S.subject(QUOTE), '【要確認】見積書（12月20日まで）');
});

test('OCR結果の空白を整える', () => {
  assert.strictEqual(S.cleanOcr('会議は 12 月 18 日の 午後'), '会議は12月18日の午後');
});
