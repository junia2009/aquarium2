// ============ アクセス集計(GoatCounter) ============
//
// 入れている理由は「どの水槽が見られているか」を知るためで、
// 誰が来たかではない。GoatCounter を選んだのもそこで、
// **Cookie を置かず、個人を識別せず、指紋も取らない**。
// 同意バナーが要らないのはそのため。
//
// ---- なぜ自動の1発を止めて、手で数えているか ----
//
// このアプリは URL が変わらない。6つの水槽を回っても location は
// ずっと同じなので、count.js の既定(読み込み時に1回だけ送る)では
// 「`/` に N 件」しか残らない。**何人来たかは分かるが、何を見たかは
// 何も分からない。**
//
// そこで index.html 側で no_onload を立てて自動送信を止め、
// ゾーンに入るたびに `/zone/<key>` として送る。ゾーン遷移は
// enterZone() 一箇所に集まっているので、数え漏れも二重計上もない。
//
// 自動送信を止めずにゾーンも数えると、起動時のハブで必ず
// 1訪問が2件になる。どちらか一方でなければならない。
//
// ---- 二重計上について ----
//
// 同じ経路を往復しても増えない。GoatCounter は同じセッションの
// 同じパスを1件にまとめるので、ハブ ⇄ 大水槽を10往復しても
// それぞれ1件。「何人が見たか」が欲しい数字なので、これでいい。
//
// ---- 手元で動かしても汚れない ----
//
// count() は内部で filter() を通していて、localhost・127.*・
// 192.168.*・file: は既定で送られない(allow_local を立てない限り)。
// 開発サーバもヘッドレスの検証も数字に入らない。
//
// ---- 読めなかったときに壊れない ----
//
// count.js は async で読む。呼びたい瞬間にまだ無いことがあるし、
// 広告ブロッカーや圏外では最後まで来ない。仕様どおり読めるまで
// 待つが、**待ち続けはしない**——溜めた分を捨てて黙って諦める。
// 集計のために水族館が止まるのは本末転倒なので。

// 読み込みを待つ間隔と、諦めるまで。
// 10秒待って来ないなら、その回線では来ない
const POLL_MS = 100;
const GIVE_UP = 100;

// 宛先がまだ雛形のままなら、何もしない。
//
// index.html の MYCODE を置き換えないまま公開すると、訪問者の
// ブラウザが存在しないホストへゾーンごとにビーコンを投げる。
// 害は無いが、無駄な要求を人に踏ませる理由も無い。
// コードを入れた瞬間に、ここは勝手に通るようになる
const configured = (() => {
  const tag = document.querySelector('script[data-goatcounter]');
  const to = tag && tag.dataset.goatcounter;
  return !!to && !to.includes('MYCODE');
})();

// まだ count.js が無いあいだに溜める分
const pending = [];
let gc = null;
let tries = 0;

const timer = configured ? setInterval(() => {
  // 公式が案内しているとおりの待ち方。async で読むので、
  // window.goatcounter はあっても count がまだ生えていないことがある
  if (window.goatcounter && window.goatcounter.count) {
    clearInterval(timer);
    gc = window.goatcounter;
    for (const v of pending.splice(0)) send(v);
    return;
  }
  if (++tries >= GIVE_UP) {
    clearInterval(timer);
    pending.length = 0;   // 溜めっぱなしにしない
  }
}, POLL_MS) : null;

function send(v) {
  // 集計で例外を投げて本編を止めない。
  // count() 自身も失敗時は warn を出すだけだが、念のため
  try {
    gc.count(v);
  } catch (err) {
    /* 集計は落ちてよい */
  }
}

/**
 * ゾーンに入ったことを1件として送る。
 *
 * @param {string} key   ゾーンの識別子(greatTank など)
 * @param {string} name  表示名(大水槽 など)
 */
export function countZone(key, name) {
  if (!configured) return;
  // パスは ASCII で固定する。表示名を直に入れると、名前を変えた
  // 瞬間に集計上は別のページになって、前後がつながらなくなる
  const v = { path: `/zone/${key}`, title: name || key };
  if (gc) send(v);
  else if (tries < GIVE_UP) pending.push(v);
}
