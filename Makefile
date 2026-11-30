# game が前提にする core の版。make gen-api（スキーマの取り出し）と make test（テスト用の core）で使う。
# 上げるときは make gen-api をやり直し、graphql/ の差分と一緒にコミットする（game#7）。
# マイルストーンの途中で、まだリリースしていない core を使うときは、make core-local で手元の ../core から作った
# diecardomain/core:local・core-migrate:local を make gen-api CORE_VERSION=local・make test CORE_VERSION=local のように引数で渡す（ここを local にしない。コミットした Makefile が、
# 手元にしか無いイメージを指さないようにするため。studio#23）
CORE_VERSION := v0.20.0

# 環境管理

# core（共有ネットワークの作成を含む）を起動してから game を起動する。core が起動済みならそのまま使う
.PHONY: up
up:
	$(MAKE) -C ../core up
	docker compose up -d --build --wait

# オプション: Cloudflare Quick Tunnel を起動し、外部公開用の URL を表示する
.PHONY: tunnel
tunnel:
	docker compose --profile tunnel up -d --build --wait
	@$(MAKE) --no-print-directory url

# 起動中の Quick Tunnel の URL を cloudflared のログから取り出して表示する（起動直後は最大30秒待つ）
.PHONY: url
url:
	@if [ -z "$$(docker compose --profile tunnel ps -q --status running game-tunnel 2>/dev/null)" ]; then \
		echo "tunnel is not running. run 'make tunnel' first" >&2; exit 1; \
	fi
	@for i in $$(seq 1 30); do \
		url=$$(docker compose logs game-tunnel 2>/dev/null | grep -o 'https://[a-zA-Z0-9-]*\.trycloudflare\.com' | tail -n 1); \
		if [ -n "$$url" ]; then echo "$$url"; exit 0; fi; \
		sleep 1; \
	done; \
	echo "tunnel URL not found within 30s. see: docker compose logs game-tunnel" >&2; exit 1

# tunnel を含む game の全サービスを停止する（core は studio も使うため止めない）。game-db のデータと pnpm のキャッシュのボリュームは残す（消すときは make clean）
.PHONY: down
down:
	docker compose --profile '*' down

# down に加えて、game-db のデータ（と pnpm のキャッシュ）のボリュームも消す。core の DB が残っていると、seed が作り直した
# プレイヤーを core が新しいプレイヤーとして扱い、前のデータが見えなくなるため、core も作り直す（ルートの make down）（game#21）
.PHONY: clean
clean:
	docker compose --profile '*' down -v

# 開発用の Turbopack のキャッシュ（.next/dev）を作り直す。画面が全体の読み直しを繰り返し、再起動でも直らないときに使う。
# キャッシュの指紋の控えを消して再起動し、起動の手順（local/game/dev.sh）にキャッシュを消させる（消す処理を dev.sh の 1 か所に置くため）。
# 依存か Next.js の設定が変わったときは、起動のときに自動で消える（studio#66・game#39）
.PHONY: dev-cache-reset
dev-cache-reset:
	docker compose exec game rm -f .next/dev-cache-key.sha256
	docker compose restart game

# マイグレーション

# 未適用のマイグレーションだけを Atlas で適用する（DB を作り直さずに、追加した migrations を反映する）
.PHONY: migrate
migrate:
	docker compose run --rm game-migrate

# migrations/ のファイルを足したら実行し、atlas.sum を作り直す（SQL と一緒にコミットする）
.PHONY: migrate-hash
migrate-hash:
	docker compose run --rm --no-deps --user $$(id -u):$$(id -g) game-migrate migrate hash --dir file:///migrations

# better-auth の設定（lib/auth.ts）と開発用 DB の差分 SQL を次の番号で生成する（例: make migrate-generate NAME=add_two_factor）。
# 先に migrate で DB を最新にしてから差分をとる。差分が無ければファイルは作られない
.PHONY: migrate-generate
migrate-generate:
	@[ -n "$(NAME)" ] || { echo "NAME=<name> を指定する（例: make migrate-generate NAME=add_two_factor）" >&2; exit 1; }
	$(MAKE) migrate
	@last=$$(ls migrations | grep -E '^[0-9]{4}_' | cut -d_ -f1 | sort | tail -n1); \
	next=$$(printf '%04d' $$(($$(expr "$${last:-0}" + 0) + 1))) && \
	file=migrations/$${next}_$(NAME).sql && \
	docker compose exec game pnpm db:generate $$file && \
	if [ -f $$file ]; then $(MAKE) migrate-hash; else echo "差分が無いためファイルは作っていない"; fi

# 開発ツール

# フォーマットを自動修正する（lint はファイルを書き換えないため、修正はこちらで行う）
.PHONY: fmt
fmt:
	docker compose exec game pnpm format

# biome check（lint + フォーマット違反の検出。ファイルは書き換えない）、型チェック、tokens.css が tokens.json とずれていないかの検査、migrations の検査（origin/main との分岐点からの変更も見る）、
# better-auth の設定と開発用 DB の差分の検査（新しい migrations は先に make migrate で適用しておく）
.PHONY: lint
lint:
	docker compose exec game pnpm lint
	docker compose exec game pnpm typecheck
	docker compose exec game node scripts/gen-tokens.ts --check
	docker compose exec game node scripts/check-ambient-motion.ts
	scripts/check-migrations.sh $$(git merge-base origin/main HEAD)
	docker compose exec game scripts/check-auth-schema.sh

# デザインシステムの app/design/tokens.json から app/design/tokens.css を作る（tokens.json を差し替えたら実行し、両方をコミットする）
.PHONY: gen-tokens
gen-tokens:
	docker compose exec game node scripts/gen-tokens.ts

# 手元の ../core から、core と core-migrate のイメージを local という版の名前で作る（Docker Hub には push しない）。
# リリースと同じ Dockerfile で作るのは、本番と同じ作りのイメージで test を通すため（開発用の air で動かす core とは中身が違う）
.PHONY: core-local
core-local:
	docker build --pull --build-arg BUILD_VERSION=local -t diecardomain/core:local -f ../core/.build/Dockerfile ../core
	docker build --pull -t diecardomain/core-migrate:local -f ../core/local/migrate/Dockerfile ../core

# 前提にする版の core のイメージから game 用 GraphQL のスキーマを取り出し（core#22）、それを読んで型を生成する。
# 生成物（graphql/）はコミットする（CI に core が無くても、ビルドと型の検査が通るように）
.PHONY: gen-api
gen-api:
	mkdir -p graphql
	docker run --rm diecardomain/core:$(CORE_VERSION) schema game > graphql/schema.graphql.tmp && mv graphql/schema.graphql.tmp graphql/schema.graphql
	docker compose exec game pnpm codegen

# テスト

# 専用の core・DB と本番用イメージの game を使い捨てで起動してテストし、終了後に破棄する（開発用の環境とは独立）。
# 落ちたときだけ、破棄する前に記録を test-failures/ に移す（scripts/save-test-failure.sh）
TEST_PROJECT := -p game-test -f compose.test.yaml
TEST_COMPOSE := CORE_VERSION=$(CORE_VERSION) docker compose $(TEST_PROJECT)

# 単体テスト（node --test。純粋な関数の決まり）。core・DB・ブラウザを起動せず、テスト用のランナーのコンテナだけを依存なしで一度動かす。
# 落ちたら E2E を待たずに止める（make test の前提にしている）。記録を残す環境が無いため save-test-failure.sh は呼ばない
.PHONY: test-unit
test-unit:
	$(TEST_COMPOSE) run --rm --no-deps --build game-test-runner pnpm test:unit; \
	status=$$?; \
	$(TEST_COMPOSE) --profile runner down -v; exit $$status

# SPEC に spec のファイルを渡すと、その E2E だけを流す（例: make test SPEC=tests/boards.spec.ts。空白で区切って複数）。
# 渡さなければすべて。どの差分で何を流すかは CLAUDE.md の「テスト」。環境の起動を変えず、ランナーが playwright test に
# そのまま渡すだけにしているのは、絞っても前準備・入口・認証の条件をすべて流すときと同じにするため（game#136）
SPEC ?=
# E2E の並列の数。対戦の E2E はテスト用の core の中で NPC が手番を進めるので、並列のテストの数だけ NPC の対戦も同時に走る。
# Playwright の既定（CPU の半分）では負荷が上がって時間切れになったので、少なめに決める（game#146。例: make test WORKERS=2）
WORKERS ?= 3

.PHONY: test
test: test-unit
	$(TEST_COMPOSE) up -d --build --wait && $(TEST_COMPOSE) run --rm --build -e SPEC="$(SPEC)" -e WORKERS="$(WORKERS)" game-test-runner; \
	status=$$?; \
	if [ $$status -ne 0 ]; then CORE_VERSION=$(CORE_VERSION) scripts/save-test-failure.sh docker compose $(TEST_PROJECT); fi; \
	$(TEST_COMPOSE) --profile runner down -v; exit $$status
