# files plugin repository 의 test, check 와 pack(docs/features.md). pack 은 pnpm pack 으로 release 를 쓴다.
.PHONY: install test test-app check pack check-range install-hooks

# test 는 이 plugin 의 테스트만 실행한다. SDK 도구와 SDK import 를 쓰지 않는다.
# The installation stage (core docs/spec/plugins.md#repositories): it installs the locked dependencies; the tests, checks and packs consume them without installing.
install:
	pnpm install --frozen-lockfile

test:
	pnpm test

# test-app runs the window checks of e2e/ against the published core application of the @soksak/window-check release that
# package.json names (docs/operations/window-checks.md). It needs a display and a person's computer, so it runs only locally and
# no workflow runs it.
test-app:
	pnpm exec sok-test-app

# check 는 package.json 이 pin 한 kit release 의 검사를 실행한다. sok-check events 는 소스에서 빠진 record 를 세고 emit 지점을
# events.json 과 대조하며(event-sources.json 이 선언 파일이다), sok-check docs 는 record 를 검사한다. application 은 release 를
# 설치할 때 plugin.json 을 검증하고, registry 검사는 release 의 공개 이름을 각 listed core 와 비교한다.
check:
	pnpm exec sok-check events --config event-sources.json --catalog events.json
	pnpm exec sok-check docs
	pnpm exec sok-check commands

pack: check
	@test -n "$(OUT)" || { echo "make pack OUT=<folder>" >&2; exit 2; }
	pnpm pack --pack-destination $(OUT)

# The commit messages and the checklist history of RANGE, because a published commit is kept. CI runs it on the commits since the
# previous release tag (core docs/spec/installation.md#release-checks). Example: make check-range RANGE=origin/main..HEAD
check-range:
	@test -n "$(RANGE)" || { echo "make check-range RANGE=<revision range>" >&2; exit 2; }
	pnpm exec sok-check commits "$(RANGE)"
	pnpm exec sok-check docs --range "$(RANGE)"

# Sets this repository to use .githooks, which checks commit messages and records at commit time.
install-hooks:
	@git config core.hooksPath .githooks
