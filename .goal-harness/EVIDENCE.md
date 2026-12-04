# Redesign continuation evidence — 2026-10-23

## Scope and environment
Local changes only. SQLite fixture contains four explicitly synthetic rows: one weekend event per Seoul/Gyeonggi/Jeju and one Seoul event outside the weekend. No production DB reads/writes, hosting operations, sync, or deployment. Existing redesign changes preserved.

## Reproduction and repair
- Before: browser selected Seoul and submitted HomeSearch; URL had no dates, region showed two events including January 2027 outside the displayed October 24–25 weekend. Explicit date assertion failed with `REGRESSION: weekend range lost on region submission`.
- Repair: pass server `satIso`/`sunIso` to HomeSearch. Native GET form serializes hidden `from`/`to` only for a selected region; nationwide uses `/weekend`.
- Keyboard review: added skip link to focusable main. Raw anchor/history interaction initially lost focus; use Next Link for framework hash focus and guard reload only on a different pathname/query. Final keyboard checks pass.
- During diagnosis, browser reused old dev chunks due existing immutable cache headers. Final check disables cache via CDP. Earlier failing iterations are not final-state results.
- Temporary fixture creation initially failed because top-level await was incompatible with this CommonJS project; wrapping in async main resolved it. Fixture stayed isolated.

## Final browser check
Command: `npx.cmd --no-install @playwright/cli -s=roadways-resume run-code --filename .goal-harness/browser-check.js`
Result: exit 0, all executable assertions passed, 16 screenshots produced. Evidence log: `output/playwright/redesign-browser-check.log`.
- First Tab reaches visible skip link; Enter focuses main.
- Keyboard region choice, focus outline, Tab to submit, Enter to search.
- Seoul URL has `from=2026-10-24&to=2026-10-25`; period text matches; January fixture absent.
- Refresh preserves filter and results; Back returns home; nationwide search shows weekend results.
- Home/weekend/region/detail HTTP 200 and no horizontal overflow at 360,390,768,1440px.
- Home controls remain within 900px initial viewport; submit height at least 44px.
- Screenshots visually sampled: home 360px and detail 390px. Other layouts have automated measurements and screenshots; physical devices not tested.
- Final browser console: 0 errors; dummy AdSense script warning about `data-nscript`. No ad-delivery claim.

## Native checks
- `pnpm.cmd test`: exit 0, 79 passed / 0 failed (final rerun after source changes).
- `pnpm.cmd lint`: exit 0, no findings (final rerun).
- `pnpm.cmd typecheck`: exit 0 before the final small navigation adjustments; final build performs type validation again.
- `node scripts/roadways-local.mjs build`: exit 0; compilation, lint/type validation and 44 static pages passed. Isolated fixture URL overrides remote settings. Existing edge-runtime/static-generation advisory only.
- `git diff --check`: passed; line-ending warning only.

## Independent review and cost record
One read-only explorer, selectable `gpt-6-luna`, max reasoning. Two bounded reviews: original search routing, then final search/skip/ad-guard changes. No concrete remaining regressions reported. Main agent owns edits and verification. Spark and the older `gpt-5.6-luna` identifier were not selectable in this runtime. Token/cost: not measured. Elapsed: not measured precisely; repeated browser checks were driven by observed failures, stale cache and final repairs.

## Limitations
No new program-level data or invented editorial recommendations. No live production or physical-device verification. Recovery: revert the specific redesign commit; preserve earlier work and source data.

## Git publication — user request 2026-10-23
User states Git push triggers existing OVH automatic deployment and supplies `D:\server-ovhcloud\.env`. Inspected environment key names only: backup/healthcheck settings, no deployment connection configuration. GitHub repository hook listing returned no entries; this does not rule out server-side polling or another deployment integration. No server or hosting configuration changed.
`git fetch origin` succeeded; main is ahead by one existing commit, behind by zero. The existing local commit is `a544874` (Event schema and empty-state improvements), already included in the validated working tree. Publish it together with the reviewed redesign. Deployment destination/success remains unverified; execution boundary is Git push.

## Public verification — 2026-10-23 10:17 KST
- Git push succeeded: `1f1b7e0..0e9019f main -> main`; final SHA `0e9019f9eeea8685e04bbb34721adde86c3a66e6`.
- GitHub CI succeeded: https://github.com/lsk7209/roadwayskr/actions/runs/39882520912 ; Hosting Cost Guard succeeded: https://github.com/lsk7209/roadwayskr/actions/runs/39882520924 . These are not deployment jobs.
- Read-only HTTP GET: `/` 200 with old heading `주말 축제는 여행고고로 한 번에`; new home hero, skip target and search form absent. `/weekend` 200; `/guides` 404; `/api/health` 401 (authentication required, not a health failure conclusion).
- Unique query `?verify=0e9019f` plus request Cache-Control no-cache gives the same old home and guides 404. Responses include `via: 1.1 Caddy`; DNS A `51.79.206.71`. No exact container SHA or deployment integration identified from public responses.
- Real browser confirms old H1 and zero `갈 곳 찾기 →` buttons. Screenshot `output/playwright/live-home-0e9019f-390.png`; snapshot `.playwright-cli/page-2026-10-23T01-17-29-664Z.yml`. Console has existing AdSense attribute warning and favicon.ico 404.
- Conclusion: GitHub publication/CI complete; latest redesign is not reflected in the public site. Automatic deployment needs investigation. No remote deployment, restart, environment, DNS, Vercel or server mutation performed.

## 2026-12-04 공식 주말 운영일

- 기간과 공식 회차를 구분한다. 12월 광안리 공식 공지를 날짜로 기록했고, 홈·주말·지역 날짜 조회는 공식 날짜를 우선 정렬한다. 공식 자료상 운영일이 없는 범위는 제외하고 운영일 미확인 후보는 표시한다.
- 회귀 테스트는 SQLite에서 페이지 제한 전 정렬, 종료 회차와 일요일 제외, 지역 집계 일치를 검증한다. 전체 테스트 80개 통과.

- OVH 5ebc31fe9d486c5c61e77881c315a1174208aaf4를 배포했다. 이전 컨테이너와 코드 마운트 복구본 보존, 임시 server/static 마운트 퇴역, 영속 DB 마운트 보존. 기존 자동 배포기는 current 응답.
- 빌드 공간 확보를 위해 재생성 가능한 패키지 색인과 보관 로그를 /srv/ovh-data/ops-cache-archive-20261204T085720Z에 검증 후 이동했다.
- 공개 390px Chromium에서 홈·주말에 광안리 12/05 표시, 상세 공식 링크, 12/06 단독 조회 제외, 가로 넘침 없음, ads.txt·사이트맵 정상 확인.

## 콘텐츠 자동 점검

- 기존 04:00 KST OVH 행사 수집을 재사용한다. 04:35 KST GitHub Actions에서 공식 출처 페이지 변경과 가이드 내부 링크를 점검해 실행 요약에 쓴다.
- 로컬 실행에서 공식 출처 5개와 내부 링크 28개가 응답했다. 첫 실행은 변경 비교 기준을 저장한다.
- 변경 감지는 정확한 날짜나 취소 여부를 판정하지 않는다. 자동 본문 재작성 및 운영 DB 변경은 이 작업에 포함되지 않았다.

## SEO 후속 개선

- 홈 제목과 H1을 전국 축제 일정 중심으로 정리하고, /weekend는 이번 주말 축제 일정으로 정리했다. 주말 기본 페이지에 CollectionPage·ItemList와 취소 확인 가이드 링크를 추가했다. 임의 날짜 조회의 noindex 유지.
- 테스트 80개, 타입 검사 및 린트, 390px 로컬 브라우저에서 홈·주말·날짜 조회 제목/본문·canonical·noindex 검증.
