#!/usr/bin/env bash
# 本番（creco.net/sagamino-kisen/）に上げる。
#   npm run deploy                … 検査とビルド → 空振り → 送る → 確かめる。どこかで失敗したら止まる
#   npm run deploy -- --dry-run   … 空振りまで（サーバーは読むだけ）。増える・変わる・消えるファイルを出す
#   npm run deploy -- --rollback  … すぐ前の版に戻す（もう一度すると、戻す前の版に替わる）
# 公開フォルダの外に展開してから、名前を替えて入れ替える（入れ替えは一瞬。途中で失敗しても、今のフォルダは残る）。
# 触るのは creco.net/sagamino-kisen/ と、公開フォルダの外の2つ（.new・.previous）だけ。隣（ブログなど）が変わっていないことも前後で比べる。
# 確かめはサーバーの中からたずね、外からはトップを1回だけ開く。外から続けて開くと、手元の回線が止められることがある。
set -euo pipefail
cd "$(dirname "$0")/.."
export LC_ALL=C

HOST=cores # 接続先は、手元の ~/.ssh/config に書いてある
SITE=creco.net
NAME=sagamino-kisen
URL=https://$SITE/$NAME/
STOPPED='One moment, please'

stop() { echo "$*" >&2; exit 1; }
MODE=${1:-deploy}
case "$MODE" in deploy | --dry-run | --rollback) ;; *) stop "使い方：npm run deploy [-- --dry-run | --rollback]" ;; esac

# サーバーで動かす関数。どの操作も、はじめに置き場所が思ったとおりの本物のフォルダかを見る
SERVER=$(cat <<'REMOTE'
set -euo pipefail
export LC_ALL=C
name=$1 site=$2
base=$HOME/domains/$site public=$HOME/domains/$site/public_html
new=$base/$name.new previous=$base/$name.previous
stop() { echo "$*" >&2; exit 1; }
[ -n "$name" ] || stop "名前が空"
real() { [ -d "$1" ] && [ ! -L "$1" ] && [ "$(readlink -f "$1")" = "$1" ]; }
real "$public" || stop "$public が本物のフォルダではない"
first=
if [ ! -e "$public/$name" ] && [ ! -L "$public/$name" ]; then first=1; else real "$public/$name" || stop "$public/$name が本物のフォルダではない"; fi
# 隣（このフォルダのほか全部）の名前・大きさ・日時・権限をまとめた値
neighbors() { find "$public" -mindepth 1 -path "$public/$name" -prune -o -printf '%y %m %s %T@ %P\n' | sort | md5sum | cut -d' ' -f1; }
# 今の版と $1 を入れ替える。今の版があれば $2 に残す
swap() {
  local before after
  before=$(neighbors)
  if [ -z "$first" ]; then mv -T "$public/$name" "$2"; fi
  mv -T "$1" "$public/$name" || { [ -n "$first" ] || mv -T "$2" "$public/$name"; stop "入れ替えに失敗したので、元に戻した"; }
  after=$(neighbors)
  if [ "$before" = "$after" ]; then echo "ok   隣のファイルは変わっていない"; else echo "NG   隣のファイルが変わった（ブログの公開と重なった？）"; exit 1; fi
}
REMOTE
)
remote() { ssh "$HOST" "bash -c $(printf '%q' "$SERVER"$'\n'"$1") - $NAME $SITE"; }
sums() { sed -E 's/^([0-9a-f]+) [ *]/\1  /' | sort -k2; }

verify() { # verify <トップの md5（空なら見ない）>
  echo "== 本番を確かめる（サーバーの中から）"
  remote "want=$1 stopped='$STOPPED'"'
    work=$(mktemp -d); trap "rm -rf \"$work\"" EXIT
    bad=0
    check() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "NG   $1（期待 $2、実際 $3）"; bad=1; fi; }
    get() { # 確認画面は200で返るので、出たらそこでやめる
      code=$(curl -s --max-time 15 -A "Mozilla/5.0 (deploy check)" -D "$work/head" -o "$work/body" -w "%{http_code}" "https://$site/$name/$1")
      ! head -c 2000 "$work/body" | grep -aqi "$stopped" || stop "確認画面が出たので、やめた（$1）"
      sleep 0.5
    }
    header() { tr -d "\r" < "$work/head" | grep -i "^$1:" | head -1 | sed "s/^[^:]*: *//"; }
    sleep 5 # .htaccess を替えてから4秒ほど、前のまま答えるため
    get ""; check "トップが開く" 200 "$code"
    [ -z "$want" ] || check "トップが今の版" "$want" "$(md5sum < "$work/body" | cut -d" " -f1)"
    script=$(grep -o "assets/[^\"]*\.js" "$work/body" | head -1)
    check "HTML は毎回確かめる" no-cache "$(header cache-control)"
    check "nosniff が付く" nosniff "$(header x-content-type-options)"
    check "CSP が付く" 1 "$(header content-security-policy | grep -c "default-src .self." || true)"
    get "$script"; check "JS が開く" 200 "$code"
    check "JS は1年おぼえる" "public, max-age=31536000, immutable" "$(header cache-control)"
    for path in og.jpg icon.svg photos/view.webp; do get "$path"; check "$path が開く" 200 "$code"; done
    get no-such-page/; check "無い URL は404" 404 "$code"
    get .htaccess; check ".htaccess は読めない" 403 "$code"
    exit "$bad"' || stop "本番の確かめが、上の行で止まりました。前の版に戻すには npm run deploy -- --rollback"
  echo "== 外からトップを1回だけ開く"
  local top
  top=$(curl -s --max-time 15 -w '\n%{http_code}' "$URL") || stop "外から開けない"
  ! head -c 2000 <<< "$top" | grep -qi "$STOPPED" || stop "外からは確認画面（$STOPPED）が出た。この回線は止められている。今日はもう開かない"
  [ "$(tail -1 <<< "$top")" = 200 ] || stop "外から見たトップが $(tail -1 <<< "$top")"
  echo "ok   外から見たトップ"
}

if [ "$MODE" = --rollback ]; then
  echo "== すぐ前の版に戻す"
  remote '[ -s "$previous/index.html" ] || stop "前の版が無い（$previous）"
    [ ! -e "$previous.swap" ] || stop "$previous.swap が残っている"
    mv -T "$previous" "$previous.swap"; swap "$previous.swap" "$previous"'
  verify ''
  echo "戻しました：$URL"
  exit
fi

echo "== 検査とビルド（並べて動かす）"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
tasks=(lint test build) pids=() failed=''
for task in "${tasks[@]}"; do npm run --silent "$task" > "$work/$task.log" 2>&1 & pids+=($!); done
for i in "${!tasks[@]}"; do
  if wait "${pids[$i]}"; then echo "ok   ${tasks[$i]}"; else echo "NG   ${tasks[$i]}"; cat "$work/${tasks[$i]}.log"; failed=1; fi
done
[ -z "$failed" ] || stop "検査かビルドが通らないので、送っていない"
for f in index.html .htaccess og.jpg icon.svg photos/view.webp; do
  [ -s "dist/$f" ] || stop "dist/$f が無い"
done
grep -q "rel=\"canonical\" href=\"$URL\"" dist/index.html || stop "canonical が $URL ではない"
! grep -rIqE '[A-Za-z0-9._%+-]+@gmail\.com' dist || stop "dist に個人のメールアドレスらしいものがある"

echo "== 空振り（サーバーは読むだけ）"
[ -z "$(find dist -type l)" ] || stop "dist にリンクがある"
remote 'echo "替える    $public/$name$([ -z "$first" ] || echo "（はじめて置く）")"; echo "公開の外  $new（送る途中）、$previous（前の版$([ ! -e "$previous" ] || echo "。今あるものは消す")）"
  echo "触らない  $(find "$public" -mindepth 1 -maxdepth 1 ! -name "$name" -printf "%f\n" | sort | tr "\n" " ")"'
remote '[ -n "$first" ] || { cd "$public/$name"; find . -type f -exec md5sum {} +; }' | sums > "$work/now"
(cd dist && find . -type f -exec md5sum {} +) | sums > "$work/next"
# フォントは細かく分かれていて多いので、名前を省いて数だけ出す
awk 'FILENAME == ARGV[1] { now[$2] = $1; next } !($2 in now) { if ($2 !~ /\.woff2$/) print "増える", $2; added++; next } now[$2] != $1 { changed++; print "変わる", $2 } { same += now[$2] == $1; delete now[$2] }
  END { for (f in now) { if (f !~ /\.woff2$/) print "消える", f; gone++ } printf "増える %d、変わる %d、消える %d、同じ %d（フォントの名前は省く）\n", added, changed, gone, same }' "$work/now" "$work/next"
[ "$MODE" = deploy ] || { echo "空振りはここまで（何も送っていない）"; exit; }

echo "== 送る"
remote 'rm -rf "$new"; mkdir "$new"'
tar -czf - -C dist . | ssh "$HOST" "tar -xzf - -C ~/domains/$SITE/$NAME.new --no-same-owner"
remote 'find "$new" -type d -exec chmod 755 {} +; find "$new" -type f -exec chmod 644 {} +; cd "$new"; find . -type f -exec md5sum {} +' | sums | cmp - "$work/next" || stop "送った中身が手元と違うので、替えていない"
remote '[ -n "$first" ] || rm -rf "$previous"; swap "$new" "$previous"'
verify "$(md5sum < dist/index.html | cut -d' ' -f1)"
echo "上げました：$URL"
