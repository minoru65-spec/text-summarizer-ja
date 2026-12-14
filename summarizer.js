/* 文章要約ロジック（抽出型）。ブラウザでもNode.jsでも動きます。 */
(function (root) {
  'use strict';

  const len = (s) => [...s].length;

  // 文に分割する（句点・感嘆符・疑問符・改行で区切る。括弧内の句点では区切らない）
  // 折り返しで途中改行された行をつなぐ（箇条書き・短い行・句点で終わる行はつながない）
  function joinLines(text) {
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    for (const raw of lines) {
      const line = raw.trim();
      const prev = out.length ? out[out.length - 1] : '';
      const bullet = /^([・●○■□◆◇▼▶►\-−*＊]|[0-9０-９]+[.．)）]|[(（][0-9０-９]+[)）]|[①-⑳])/.test(line);
      if (line && prev && !bullet && len(prev) >= 16 && !/[。．！？!?:：」』）)]$/.test(prev)) {
        out[out.length - 1] = prev + line;
      } else out.push(line);
    }
    return out.join('\n');
  }

  function splitSentences(text) {
    const src = joinLines(text);
    const out = [];
    let buf = '';
    let depth = 0;
    const open = '「『（(【［[';
    const close = '」』）)】］]';
    for (const ch of src) {
      if (open.includes(ch)) depth++;
      if (close.includes(ch) && depth > 0) depth--;
      if (ch === '\n') {
        if (buf.trim()) out.push(buf.trim());
        buf = '';
        depth = 0;
        continue;
      }
      buf += ch;
      if (depth === 0 && /[。．！？!?]/.test(ch)) {
        out.push(buf.trim());
        buf = '';
      }
    }
    if (buf.trim()) out.push(buf.trim());
    return out.filter((s) => s.replace(/[\s。、．，]/g, '').length > 0);
  }

  // あいさつ・定型文（要約では優先度を下げる）
  const BOILER = [
    /お世話になっております/, /お世話になります/, /お疲れ様です/, /お疲れさまです/,
    /よろしくお願い(いた|致)?します/, /よろしくお願い申し上げます/, /以上(、|です|となります)/,
    /^(拝啓|敬具|前略|草々)/, /いつも(大変)?お世話/, /ご確認(の程|のほど)?よろしく/,
    /^[^\s]{1,12}(様|さま|殿|各位)[。、\s]*$/, /^[\-ー=＝_＿*＊・]+$/,
    /^(株式会社|有限会社)?[^。]{0,20}(部|課|室|チーム)[^。]{0,12}です。?$/, /^(何卒|引き続き)/,
    /ご不明(な|の)点/, /お問い合わせください/, /お気軽に/,
  ];

  // 重要度を上げる手がかり語
  const CUES = [
    [/(結論|要点|ポイント|重要|必ず|至急|大至急|必須|注意)/, 2.0],
    [/(お願い|依頼|ください|下さい|いただけ|頂け|してほしい)/, 1.4],
    [/(締切|締め切り|期限|までに|期日|納期)/, 1.8],
    [/(決定|決まり|変更|中止|延期|開始|終了|完了|導入|廃止)/, 1.4],
    [/(理由|ため|原因|目的|背景)/, 0.6],
    [/(予定|日時|日程|会議|打ち合わせ|打合せ|ミーティング|場所|会場)/, 1.0],
    [/\d{1,4}[年月日時分%％円人件個]|[０-９]+[年月日時分円人件]|(月|火|水|木|金|土|日)曜/, 1.2],
  ];

  // 語の抽出（漢字・カタカナ・英数字の連続を「語」とみなす）
  const TOKEN_RE = /[一-鿿々〆ヵヶ]{2,}|[゠-ヿー]{2,}|[A-Za-z][A-Za-z0-9\-]{1,}|[0-9０-９]+[年月日時分%％円人件個]/g;
  const STOP = new Set(['今回', '以下', '以上', '場合', '必要', '可能', '対応', '確認', '関係', '状況', '内容', '予定', '自分', '皆様', '皆さま', '本日', '今後', '一部', '全体', '問題', '程度', '方法', '時間', 'お願い']);

  function tokens(s) {
    return (s.match(TOKEN_RE) || []).map((t) => t.replace(/ー+$/, ''));
  }

  // 冗長な言い回しを短くする（意味が変わらない範囲）
  const COMPRESS = [
    [/させていただきます/g, 'します'], [/させていただき/g, 'し'], [/させて頂きます/g, 'します'],
    [/いたします/g, 'します'], [/致します/g, 'します'],
    [/につきましては/g, 'は'], [/については/g, 'は'], [/におきましては/g, 'は'],
    [/することができます/g, 'できます'], [/することができる/g, 'できる'], [/することが可能です/g, 'できます'],
    [/ということです/g, 'とのことです'], [/ということ/g, 'こと'], [/というように/g, 'ように'],
    [/と思っております/g, 'と考えます'], [/と考えております/g, 'と考えます'], [/と思われます/g, 'とみられます'],
    [/しておりますので/g, 'しているので'], [/しております/g, 'しています'], [/となっております/g, 'です'], [/となります/g, 'です'],
    [/でございます/g, 'です'], [/ございます/g, 'あります'],
    [/(ご|お)?(確認|検討|対応|返信|連絡|協力|参加|出席)(の程|のほど)?(よろしく)?お願い(いた|致)?します/g, '$1$2をお願いします'],
    [/いたしました/g, 'しました'], [/致しました/g, 'しました'],
    [/いただけますと幸いです/g, 'ください'], [/いただければ幸いです/g, 'ください'], [/頂けますと幸いです/g, 'ください'],
    [/いただけますでしょうか/g, 'ください'], [/いただけますか/g, 'ください'], [/頂けますでしょうか/g, 'ください'],
    [/のでしょうか/g, 'か'], [/ではないでしょうか/g, 'と考えます'],
    [/(大変|非常に|とても|誠に|まことに)/g, ''],
    [/^(なお|また|さて|ちなみに|そして|ところで|まず|つきましては|ついては|そのため|したがって|ただし)[、,]/g, ''],
    [/[ 　]+/g, ' '],
  ];

  function compress(s) {
    let t = s;
    for (const [re, rep] of COMPRESS) t = t.replace(re, rep);
    return t.trim();
  }

  // それでも長い文は読点で区切った節を後ろから削る（必須語を含む節は残す）
  function trimSentence(s, max, keep) {
    if (len(s) <= max) return s;
    const end = /[。！？!?]$/.test(s) ? s.slice(-1) : '。';
    const body = s.replace(/[。！？!?]$/, '');
    const parts = body.split(/(?<=、)/);
    // 必須語を含む節と先頭・末尾（述語）の節を優先
    const n = parts.length;
    const pr = parts.map((p, i) => {
      let w = 0;
      if (keep.some((k) => k && p.includes(k))) w += 100;
      if (i === n - 1) w += 50;
      if (i === 0) w += 20;
      w += tokens(p).length;
      return { p, i, w };
    });
    const picked = [];
    let total = len(end);
    for (const x of [...pr].sort((a, b) => b.w - a.w)) {
      if (total + len(x.p) <= max) { picked.push(x); total += len(x.p); }
    }
    if (picked.length) {
      const r = picked.sort((a, b) => a.i - b.i).map((x) => x.p).join('').replace(/、$/, '') + end;
      if (len(r) <= max) return r;
    }
    // 最後の手段：文字数で切る
    const chars = [...body];
    return chars.slice(0, Math.max(1, max - 1)).join('') + '…';
  }

  function scoreSentences(sents, keep) {
    const freq = new Map();
    sents.forEach((s) => {
      for (const t of new Set(tokens(s))) {
        if (STOP.has(t)) continue;
        freq.set(t, (freq.get(t) || 0) + 1);
      }
    });
    const n = sents.length;
    const isBoiler = sents.map((s) => BOILER.some((re) => re.test(s)));
    const firstReal = isBoiler.indexOf(false);
    return sents.map((s, i) => {
      const ts = tokens(s).filter((t) => !STOP.has(t));
      let score = 0;
      for (const t of new Set(ts)) score += Math.log(1 + (freq.get(t) || 0)) * Math.min(3, [...t].length / 2);
      score /= Math.sqrt(Math.max(8, len(s)) / 8);
      for (const [re, w] of CUES) if (re.test(s)) score += w;
      if (i === firstReal) score += 2.5;
      if (i === firstReal + 1) score += 0.5;
      if (/(について|に関して|の件)/.test(s)) score += 0.8;
      if (i === n - 1 && n > 3) score += 0.3;
      if (isBoiler[i]) score -= 4;
      if (len(s) < 6) score -= 2;
      const must = keep.some((k) => k && s.includes(k));
      return { s, i, score, must };
    });
  }

  function summarize(text, maxChars, keepList) {
    const keep = (keepList || []).map((k) => k.trim()).filter(Boolean);
    const max = Math.max(10, Math.floor(maxChars) || 100);
    const clean = String(text || '').trim();
    if (!clean) return '';
    const sents = splitSentences(clean);
    if (!sents.length) return '';
    const scored = scoreSentences(sents, keep);

    const end = (t) => (/[。！？!?」』）)]$/.test(t) ? t : t + '。');
    const items = scored.map((x) => ({ ...x, c: end(compress(x.s)) }));
    const picked = [];
    let total = 0;
    const covered = new Set();
    const add = (i, t) => { picked.push({ i, s: t }); total += len(t); keep.forEach((k) => { if (t.includes(k)) covered.add(k); }); };

    // 1) 省略しない語句を含む文を先に入れる（入らなければ節を削って入れる）
    for (const x of items.filter((y) => y.must).sort((a, b) => b.score - a.score)) {
      if (keep.filter((k) => x.s.includes(k)).every((k) => covered.has(k))) continue;
      if (total + len(x.c) <= max) add(x.i, x.c);
      else {
        const room = max - total;
        if (room >= 8) {
          const t = trimSentence(x.c, room, keep.filter((k) => !covered.has(k)));
          if (total + len(t) <= max) add(x.i, t);
        }
      }
    }
    // 2) 残りの字数で、重要度の合計が最大になる文の組み合わせを選ぶ（ナップサック法）
    const used = new Set(picked.map((p) => p.i));
    const rest = items.filter((x) => !used.has(x.i) && x.score > -1);
    const cap = max - total;
    if (cap > 0 && rest.length) {
      const W = rest.map((x) => len(x.c));
      const V = rest.map((x) => Math.max(0.05, x.score));
      const best = new Float64Array(cap + 1);
      const take = rest.map(() => new Uint8Array(cap + 1));
      rest.forEach((x, k) => {
        for (let w = cap; w >= W[k]; w--) {
          const v = best[w - W[k]] + V[k];
          if (v > best[w]) { best[w] = v; take[k][w] = 1; }
        }
      });
      let w = cap;
      for (let k = rest.length - 1; k >= 0; k--) if (take[k][w]) { add(rest[k].i, rest[k].c); w -= W[k]; }
    }
    // 3) 1文も入らない場合は、最も重要な文を削って入れる
    if (!picked.length) {
      const top = [...items].sort((a, b) => b.score - a.score)[0];
      add(top.i, trimSentence(top.c, max, keep));
    }
    let out = picked.sort((a, b) => a.i - b.i).map((x) => x.s).join('');
    if (len(out) > max) out = trimSentence(out, max, keep);
    return out;
  }

  // ===== メール件名 =====
  // 上から順に判定し、最初に当てはまった種類を使う
  const TAGS = [
    [/(お詫び|申し訳(ござい|あり)ません|謝罪|ご迷惑をおかけ)/, 'お詫び'],
    [/(障害|不具合|トラブル|システムエラー|停止しております|停止しました)/, '障害報告'],
    [/(中止|延期|移転|差し替え)(に|と|が|を|し|いた|致|します|いたします|となりました)|変更(になりました|となりました|いたします|します|させていただき|のお知らせ)/, '変更のお知らせ'],
    [/(日程|候補日|ご都合).{0,20}(調整|教えて|伺い|お知らせください|ご連絡ください)/, '日程調整'],
    [/(説明会|会議|打ち合わせ|打合せ|ミーティング|研修|セミナー|イベント|懇親会).{0,30}(開催|行います|実施|ご案内)|ご案内(いた|致)?します/, 'ご案内'],
    [/(ご確認|ご回答|ご返信|ご承認|ご提出|回答|返信|提出).{0,15}(お願い|ください|下さい|幸い)/, '要確認'],
    [/(お願い|ご依頼|依頼|いただけますでしょうか|していただけ)/, 'ご依頼'],
    [/(見積|お見積)/, 'お見積り'],
    [/(請求書|お支払い|振込|支払)/, 'ご請求'],
    [/(報告|結果|実績|完了しました|進捗)/, 'ご報告'],
    [/(お知らせ|案内|周知)/, 'お知らせ'],
    [/(相談|ご相談)/, 'ご相談'],
  ];

  const DATE_RE = /(\d{1,2}|[０-９]{1,2})月(\d{1,2}|[０-９]{1,2})日(（[月火水木金土日]）|\([月火水木金土日]\))?/;

  // 相手に求める期限（「〜までにご回答ください」など）
  function findDeadline(sents) {
    for (const s of sents) {
      const m = s.match(new RegExp(DATE_RE.source + '([\\s　]?\\d{1,2}[:：時]\\d{0,2}分?)?\\s*(まで|迄)'));
      const after = s.slice(m ? m.index + m[0].length : 0).split(/[、。]/);
      const clause = m ? (/^に?$/.test(after[0]) ? after.slice(0, 2).join('') : after[0]) : '';
      if (m && /(ください|下さい|お願い|提出|回答|返信|締切|締め切り|期限|幸い|必須)/.test(clause)) {
        return m[0].replace(/\s*(まで|迄)$/, '').replace(/\s+/g, '');
      }
    }
    return '';
  }

  // 主題から長い修飾語を落とす（「来月から始まる新しい勤怠管理システムの導入」→「勤怠管理システムの導入」）
  function shortenTopic(t) {
    let r = t.replace(/^(この度|このたび|先日|本日|今回|さて|標記|表題|件名|以下|下記)[はのの、]?/, '').replace(/^[のはがをにで、]/, '');
    if (len(r) > 8) {
      const m = r.match(/^.*[るたいなだ](?=[一-鿿゠-ヿA-Za-z0-9])/);
      if (m && len(r) - len(m[0]) >= 3) r = r.slice(m[0].length);
    }
    r = r.replace(/^(ご|お)(?=[一-鿿])/, '');
    if (len(r) > 24) r = [...r].slice(0, 24).join('');
    return r;
  }

  function topicOf(sents) {
    const re = /([^\s。、「」『』]{2,30}?)(について|の件|に関して|に関する|のご案内|のお知らせ|のお願い)/;
    for (const s of sents) {
      if (BOILER.some((b) => b.test(s))) continue;
      const m = s.match(re);
      if (m) {
        const t = shortenTopic(m[1]);
        if (len(t) >= 2) return t;
      }
    }
    // 見つからなければ頻出語を組み合わせる
    const freq = new Map();
    const firstPos = new Map();
    sents.forEach((s, i) => {
      if (BOILER.some((b) => b.test(s))) return;
      for (const t of tokens(s)) {
        if (STOP.has(t) || /^[0-9０-９]/.test(t) || [...t].length < 2) continue;
        freq.set(t, (freq.get(t) || 0) + 1);
        if (!firstPos.has(t)) firstPos.set(t, i);
      }
    });
    const w = (e) => e[1] * Math.min(4, [...e[0]].length);
    const top = [...freq.entries()]
      .sort((a, b) => w(b) - w(a) || firstPos.get(a[0]) - firstPos.get(b[0]))
      .slice(0, 2).map((x) => x[0]);
    return top.join('・');
  }

  function subject(text) {
    const clean = String(text || '').trim();
    if (!clean) return '';
    const sents = splitSentences(clean);
    const real = sents.filter((s) => !BOILER.some((re) => re.test(s)));
    const body = real.join('');
    let tag = 'ご連絡';
    for (const [re, t] of TAGS) if (re.test(body)) { tag = t; break; }
    const topic = topicOf(sents);
    const dl = findDeadline(real);
    let tail = '';
    if (dl) tail = `（${dl}まで）`;
    else if (/^(ご案内|日程調整|変更のお知らせ)$/.test(tag)) {
      const key = real.find((x) => DATE_RE.test(x) && /(開催|実施|行います|行う|予定|日程|候補|変更|延期)/.test(x)) || body;
      const m = key.match(DATE_RE);
      if (m) tail = `（${m[1]}月${m[2]}日）`;
    }
    return `【${tag}】${topic || tag}${tail}`;
  }

  // OCR結果の整形（日本語の文字間に入る空白を除く）
  function cleanOcr(text) {
    return String(text || '')
      .replace(/([　-ヿ一-鿿＀-￯])[ \t]+(?=[　-ヿ一-鿿＀-￯])/g, '$1')
      .replace(/([　-ヿ一-鿿＀-￯])[ \t]+(?=[　-ヿ一-鿿＀-￯])/g, '$1')
      .replace(/([\u3000-\u30FF\u4E00-\u9FFF\uFF00-\uFFEF])[ \t]+(?=[0-9])/g, '$1')
      .replace(/([0-9])[ \t]+(?=[\u3000-\u30FF\u4E00-\u9FFF\uFF00-\uFFEF])/g, '$1')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  const api = { summarize, subject, splitSentences, cleanOcr, length: len };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Summarizer = api;
})(typeof window !== 'undefined' ? window : globalThis);
