# 파일 plugin

[English](README.md)

Plugin 형식은 soksak core spec(`docs/spec/plugins.md`)이 정한다.

```sh
make test                                   # 이 plugin의 test
make check                                  # 고정된 kit release의 event source check와 document 검사
make pack OUT=<folder> # plugin release
make install-hooks                                  # clone 후 한 번: commit 때 commit message와 record를 검사
```

`make check`는 `package.json`이 pin한 kit의 event source 검사와 document 검사를 실행한다. application은 release를 설치할 때 `plugin.json`을 검증하고, registry 검사는 release의 exposed 이름을 각 listed core의 선언과 비교한다.

Checklist는 [docs/features.md](docs/features.md)다.

## Release

`main` push와 pull request는 `.github/workflows/ci.yml`의 검사를 실행하고, push는 아무것도 release하지 않는다. 사람이 로컬에서 확인한 뒤 `gh workflow run release.yml -R soksak-app/plugin-files --ref main`으로 release를 시작한다. 그 run은 같은 검사를 실행하고, kit의 release gate는 원격에 tag가 없을 때만 `package.json`이 선언한 version을 release한다.
