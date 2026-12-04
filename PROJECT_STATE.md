# Current project state — 2026-10-23

## Purpose and current work
Travel festival discovery site (여행고고). Resume entrypoint: this document; detailed continuation evidence: `.goal-harness/EVIDENCE.md`. `STATUS.md` retains the earlier project history and account TODOs.

The “주말 편집부” redesign stages 1–2 were committed and pushed as `0e9019f` to main. This continuation fixes home region searches losing the displayed weekend, adds a keyboard skip link, and allows hash navigation without an unnecessary Auto Ads document reload. Home search uses a native GET form consistent with the existing full-document ad navigation policy.

## Changed files in this continuation
- `components/home/HomeSearch.tsx`, `app/page.tsx`: pass the rendered weekend range into regional GET searches.
- `app/layout.tsx`: skip link and focusable main target.
- `components/ads/AdDocumentGuard.tsx`: history reload only when pathname or query differs from the ad document.
- `.goal-harness/`: goal, plan, executable browser check and evidence.

## Verification
Browser checks passed with synthetic local SQLite data: home, weekend, region, detail at 360/390/768/1440px; no horizontal overflow; search controls in first viewport; keyboard selection/submission and skip focus; selected period retained after refresh; back returns home; outside-weekend event excluded. Screenshots: `output/playwright/redesign-*.png` (ignored). Native tests: 79 passed; lint passed; isolated production build including type validation passed (44 static pages). Local verification scope complete.

## Risks and remaining work
- Live check on 2026-10-23 10:17 KST: main `0e9019f` GitHub CI and Hosting Cost Guard passed, but public `roadways.kr` still serves the old home heading, without the new search/skip link; `/guides` returns 404. Cache-bypassed HTTP requests and a real browser agree. DNS A is `51.79.206.71`, response includes `via: 1.1 Caddy`. Latest public deployment is NOT verified and current content differs from the pushed code. No server/container settings were changed. Physical devices remain untested.
- The home date display is informational; arbitrary date selection and detailed program tables are future work. Program tables and editorial recommendations require source data and validity periods.
- Dev static chunks use existing immutable headers; browser verification disables cache. Dummy AdSense test publisher emitted a script-attribute warning; no browser console errors in the final run. This is not ad-delivery verification.
- Existing account TODOs and dependency audit remain in `STATUS.md`.

## Next actions
1. Investigate the existing OVH automatic deployment connection, source branch/image and service version using read-only access; latest pushed code is not publicly reflected. Do not infer deployment success from CI.
2. Resume program/source presentation only with program-level evidence; retain unknown states.
3. Address dependency findings in a separately bounded audit.

## Automatic-deployment investigation checkpoint
GitHub investigation found no OVH build/deployment workflow in roadwayskr; CI does not invoke a build or deploy. Fresh read-only OVH snapshot shows the production container healthy but started October 21, before this push. Existing SSH host key is known. Correction: supplied `.env` contains free-form VPS/Username/password data missed by the initial KEY=VALUE inventory. A single supplied-account password attempt failed because SSH offers publickey authentication only, not because the password was proven incorrect. The owner's ovh-deploy-smoke repository is a manual staging example, not the production poller. Required next input: existing SSH private-key path or an existing read-only server administration channel. No runtime repair target is established; no new workflow or server mutations performed. See `.goal-harness/OVH-REPAIR.md`. Current deployment diagnosis is blocked on access; source implementation remains verified and pushed.

## Explicit stop — 2026-10-23
User requested termination. No further operational work. GitHub main `0e9019f` and CI are complete; last live check did not show the redesign. OVH automatic deployment is unresolved. Existing local SSH keys were inventoried by filename/format only; none identified as OVH-specific. No remote server settings, containers, DNS, credentials or data changed. Investigation/state documents have local uncommitted updates; application code remains at the pushed commit. Resume only when asked, from these records and actual Git/server state.

## 2026-12-04 주말 운영일 개선

- 홈·주말·지역 날짜 조회에 공식 운영일 우선 정렬과 운영일 표시를 반영했다. 검증 내역은 .goal-harness/EVIDENCE.md에 기록했다.
- OVH 자동 배포의 현재 컨테이너 기록을 실제 운영 상태와 대조 중이다.

- 2026-12-04 18:08 KST에 OVH 5ebc31f 운영 배포 완료. 자동 배포 점검 current, 운영 healthy. 390px 모바일 홈·주말·상세에서 운영일과 공식 링크 확인.

- 콘텐츠 점검 워크플로를 추가했다. 공식 출처 변경 및 가이드 내부 링크 결과는 GitHub Actions의 실행 요약을 참조한다.

- SEO 후속으로 홈과 주말 목록의 검색 의도를 구분하고, 주말 목록에 화면과 일치하는 CollectionPage 데이터를 붙였다. GSC URL 접두어 속성의 2026-11-04~12-01 기준은 노출 1회, 클릭 0회, 평균 27위다. OVH 배포 시작은 디스크 여유를 확인한다.
