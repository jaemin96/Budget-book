# DB 백업 / 복원 스크립트

Supabase Postgres(`public` 스키마)를 `backups/*.dump`로 백업하고 다시 넣는 PowerShell 스크립트입니다.

| 스크립트 | 역할 |
|---|---|
| `db-backup.ps1` | DB → `backups/<target>-<yyyyMMdd-HHmmss>.dump` |
| `db-restore.ps1` | `.dump` → DB (기본: 데이터만, FK 순서, 단일 트랜잭션) |

## 준비

- **PostgreSQL 17 이상 클라이언트**(`pg_dump`, `pg_restore`)가 PATH 또는 `C:\Program Files\PostgreSQL\<ver>\bin`에 있으면 사용합니다.
  없으면 Docker(`postgres:17`)로 실행하므로 Docker Desktop이 켜져 있어야 합니다.
- 접속 정보는 `apps/bbserver`의 env 파일에서 읽습니다.

  | Target | 파일 | 키 |
  |---|---|---|
  | `dev` (기본) | `apps/bbserver/.env` | `DIRECT_URL` (없으면 백업은 `DATABASE_URL`) |
  | `prod` | `apps/bbserver/.env.production.local` | `DIRECT_URL` |

- URL은 **Session pooler(5432)** 를 쓰세요. Transaction pooler(6543)는 경고가 뜹니다.
  형식: `postgresql://postgres.<project-ref>:<password>@aws-<n>-<region>.pooler.supabase.com:5432/postgres`
- 비밀번호는 `PGPASSWORD`로만 전달되고 출력되지 않습니다.
- `backups/`, `*.dump`는 gitignore 대상입니다. **개인정보가 들어 있으니 커밋/공유 금지.**

## 백업

`apps/bbserver`에서:

```powershell
pnpm db:backup          # dev
pnpm db:backup:prod     # prod
```

옵션(직접 실행 시):

```powershell
./scripts/db-backup.ps1 -Target prod -Engine docker   # auto | local | docker
```

끝나면 파일 경로, 크기, 포함된 테이블 목록이 출력됩니다.

## 복원

> 기본 모드는 **데이터만** 넣습니다. 대상 DB에 스키마가 먼저 있어야 하고(`prisma migrate deploy` 등),
> 테이블은 비어 있어야 합니다. 키가 겹치면 전체가 롤백되어 아무것도 들어가지 않습니다.

`apps/bbserver`에서:

```powershell
pnpm db:restore -- -DryRun                                        # 대상/순서만 확인 (쓰기 없음)
pnpm db:restore -- -Dump ../../backups/prod-20261204-110656.dump  # dev로 복원
pnpm db:restore:prod -- -Dump ../../backups/<file>.dump           # prod로 복원
```

- `-Dump`를 생략하면 `backups/`의 가장 최근 파일을 씁니다.
- 실행 전에 대상 project ref를 직접 입력해야 진행됩니다(`-Force`로 생략).

다른 env 파일/키로 복원(예: 새 프로젝트로 이전할 때):

```powershell
./scripts/db-restore.ps1 -EnvFile apps/bbserver/.env.local -UrlKey SEOUL_DIRECT_URL -DryRun
```

빈 DB에 스키마까지 같이 넣기:

```powershell
./scripts/db-restore.ps1 -EnvFile apps/bbserver/.env.local -UrlKey NEW_DIRECT_URL -WithSchema
```

| 옵션 | 설명 |
|---|---|
| `-Dump <path>` | 복원할 파일 (기본: 최신) |
| `-Target dev\|prod` | env 파일 선택 (기본 dev) |
| `-EnvFile`, `-UrlKey` | 접속 URL을 읽을 파일/키 직접 지정 |
| `-WithSchema` | 스키마 + 데이터 (빈 DB용) |
| `-DryRun` | 계획만 출력 |
| `-Force` | 확인 입력 생략 |
| `-Engine auto\|local\|docker` | 실행 방식 |

복원 후에는 원본과 행 수를 비교하세요:

```sql
select (select count(*) from "User") u, (select count(*) from "Account") a,
       (select count(*) from "Transaction") t, (select count(*) from _prisma_migrations) m;
```

## 자주 나는 오류

| 메시지 | 원인 / 해결 |
|---|---|
| `Could not parse ...` | URL 형식 오류. 호스트에 `aws-?`처럼 자리표시가 남았는지, `/postgres`가 끝에 있는지 확인 |
| `Password is still a [PLACEHOLDER]` | `[YOUR-PASSWORD]`를 실제 비밀번호로(대괄호 없이) 교체 |
| `duplicate key value` | 대상 테이블에 이미 데이터가 있음 → 비우거나 새 DB 사용 |
| `Docker is not running` | PostgreSQL 17+ 클라이언트를 설치하거나 Docker Desktop 실행 |
| 비밀번호에 특수문자 | URL 인코딩 권장 (`@`→`%40`, `#`→`%23`, `/`→`%2F`) |
