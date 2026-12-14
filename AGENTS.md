# AGENTS.md — Pose Manager (`manager_-vora` / Évora Models)

Complete handoff guide for AI coding agents working on this repository. Keep all copy, validations, security boundaries, and theme parity strictly aligned with the conventions below.

---

## 1. Project Overview & Stack

- **Product / Client:** Pose Manager (`manager_-vora`), talent & casting agency management platform built for **Évora Models**.
- **Frontend:** React + Vite 6 + Tailwind CSS + Lucide icons (`lucide-react`) + `react-easy-crop` + `jspdf`.
- **Backend / Data / Auth:** Firebase (`firebase/firestore`, `firebase/auth`).
- **Media Storage:** Cloudflare R2 via Netlify Function (`netlify/functions/r2-upload-url.js`) and client-side WebP-first compression (`browser-image-compression`) in `src/services/storageService.js` (`uploadMediaToR2` with `IMAGE_COMPRESSION_PRESETS`: `photo` 1600px/0.82/0.4MB and `composite` 2200px/0.88/1.2MB, JPEG fallback). Legacy `cloudinaryService.js` has been removed, while legacy Cloudinary URLs already stored in Firestore remain 100% compatible.
- **Image Rendering:** `src/components/ui/SmartImage.jsx` provides `IntersectionObserver` lazy loading, shimmer skeleton placeholders, smooth fade-in, and fallback icons across cards, lists, dashboard, overview tabs, and the Media Trash.
- **Hosting / Config:** Netlify (`netlify.toml`, `netlify/functions/`).
- **Package Manager:** `npm` ONLY (`npm install ...`, `npm run build`). Never create `pnpm-lock.yaml`.
- **Shell Environment:** Windows PowerShell 5.1 (`;` for command separation; do not use `&&` or `||`).

### Folder Layout

- `src/components/` — Reusable UI components (`Header.jsx`, `ThemeToggle.jsx`, `ComingSoon.jsx`, `ProfilePhotoEditorModal.jsx`, `AddTalent.jsx`, `CompoMakeEditor.jsx`, `FilterSidebar.jsx`, `talent-form/`, `talents/`, `ficha/`, `projects/`, `settings/`).
- `src/constants/` — Canonical option lists and normalizers (`ethnicityOptions.js`, `locations.js`).
- `src/context/` — Global React contexts (`AuthContext.jsx`, `ThemeContext.jsx`, `PendingActionsContext.jsx`).
- `src/data/` — Form option definitions (`talentFormOptions.js`) and sidebar filter definitions (`mockFilters.ts`).
- `src/hooks/` — Custom hooks (`useFormDraft.js`).
- `src/pages/` — Top-level pages (`Dashboard.jsx`, `Talentos.jsx`, `FichaOnline.jsx`, `AtualizarPolas.jsx`).
- `src/services/` — Firestore & media services (`talentsService.js`, `talentUpdatesService.js`, `auditLogService.js`, `storageService.js`).
- `src/types/` — TypeScript types for filters/data (`filters.ts`, `firestore.ts`).
- `src/utils/` — Pure helpers (`fichaValidation.js`, `bodyDetailsUtils.js`, `talentFilterUtils.js`, `compositeExporter.js`, `masks.js`).
- `netlify/functions/` — Serverless endpoints (`r2-upload-url.js`).
- `firestore.rules` — Firestore Security Rules.
- `public/` — Static assets (`/Management.svg`, `/Managemnet.svg`, `/pose manager.png`, `/fundo_soon.mp4`, mannequin guides `/manequim_*.jpg`, measurement guides `/guia_de_medição_masculino.jpeg` and `/guia_de_medição_feminino.jpeg`).

### Active vs. Under-Development Modules

- **Active & Live:** `Dashboard`, `Talentos`, `Pacotes`, `CompoMake`, plus public forms `/ficha-online`, `/atualizar-polas`, `/atualizar-polas/:talentId`, `/pacote/:token`.
- **Temporarily Gated in Navbar (`LAUNCH_ENABLED_MODULES`):** `Contatos`, `Webmail`, `Projetos`, `Calendário`, `Estatísticas`, `Contabilidade` (original page files remain intact for future activation).

---

## 2. Design System, UI & Compatibility Conventions

- **Editorial Monochrome System:** Strict parity between **Dark Mode** and **Light Mode** (`src/context/ThemeContext.jsx`, `src/components/ThemeToggle.jsx`, `src/index.css`).
  - **Dark Mode:** `#09090B` canvas, `#141417` cards/drawers, `#27272A` borders, `#FAFAFA` primary CTA/text, high-contrast `text-zinc-200` form labels.
  - **Light Mode:** `html[data-theme="light"]` with `#F4F4F5` canvas, `#FFFFFF` cards, `#E4E4E7` borders, `#09090B` primary text & inverted buttons.
  - Use explicit `theme-dark-preserve`, `.photo-overlay-badge`, `.pending-photo-badge`, and `data-*` attribute hooks documented in `src/index.css` so Light Mode inversions never wash out photo badges, amber pending banners, drawer tabs, or red alert toasts.
- **Language:** All user-facing copy, labels, placeholders, buttons, toasts, and validation errors must be in **PT-BR**.
- **iOS Safari & Mobile Compatibility:**
  - Keep `input[type="date"]` strictly contained inside `min-w-0 w-full overflow-hidden` containers with `block w-full min-w-0 max-w-full box-border appearance-none` (paired with `src/index.css` WebKit rules).
  - Always use `text-base sm:text-sm` (`16px` on mobile) on text/select/date inputs to prevent iOS Safari auto-zoom.
  - Set `inputMode="numeric"` on all numeric inputs (`CEP`, `Telefone`, `RG`, `CPF`, `Agência`, `Conta`, `CPF / CNPJ do Titular`).

---

## 3. Security & Critical Guardrails

- **Zero Public Reads on `talents`:**
  - `firestore.rules` locks public read access on `talents` to protect CPF, RG, and PIX/banking data.
  - Public unauthenticated pages (`src/pages/FichaOnline.jsx`, `src/pages/AtualizarPolas.jsx`) must **NEVER** query or read from `talents` (write-only submissions).
- **`AtualizarPolas.jsx` Query Params:**
  - Receives `nome`, `unidade`, and `genero` exclusively via URL query params (`?nome=...&genero=...`) generated by `SharePolasModal` / `Talentos.jsx` / `TalentOverviewModal.jsx`, never by querying Firestore.
- **Immutable `activity_logs` & Safe Logging:**
  - `activity_logs` allows append-only creates and denies `update` / `delete` in `firestore.rules`.
  - Every `logActivity(...)` call must stay wrapped in `try/catch` so logging failures never break saving, editing, approving, or deleting a talent.
- **Cloudflare R2 Credentials:**
  - Never expose `R2_ACCESS_KEY_ID` or `R2_SECRET_ACCESS_KEY` in frontend `VITE_*` variables — keep them strictly inside `netlify/functions/r2-upload-url.js`.
  - Keep `requestChecksumCalculation: 'WHEN_REQUIRED'` and `responseChecksumValidation: 'WHEN_REQUIRED'` on `S3Client`, and match `ContentType` (`finalFile.type`) between presign and `PUT`.
- **Soft-Deleted Talents (`isDeleted === true`):**
  - Always exclude `talent.isDeleted === true` from active talent lists, search, sidebar filters, `CompoMake`, `Dashboard` KPIs/charts/birthdays, `PendingActionsContext`, the Pending Action Banner, and the Navbar badge.
- **Local Drafts Privacy:**
  - Never persist sensitive `paymentInfo` (PIX / bank fields) in `localStorage` via `useFormDraft`.
  - Strip/ignore browser `File` / `Blob` objects when serializing drafts.
- **30-Day Media Trash (`media_trash`) Guardrails:**
  - `firestore.rules` restricts `media_trash` (`allow read, write: if request.auth != null;`) to authenticated agency users only.
  - **NEVER** delete Cloudflare R2 objects when moving images to the Trash (`moveMediaToTrash`) — keep R2 files intact for 30 days so thumbnails render in `MediaTrashModal` and restoration is instant. Optional R2 cleanup (`/.netlify/functions/r2-delete-object`, gracefully ignored if unavailable) runs only on permanent delete or 30-day automatic purge (`permanentlyDeleteTrashMedia` / `purgeExpiredTrashMedia`).
  - Keep `media_trash` (30-day photo/image trash) completely separate from the 24-hour Talent profile soft-delete quarantine (`isDeleted` / `scheduledDeleteAt`).
- **Build & Verification Gate:**
  - Always verify code changes with `npm run build` (must exit `0`) and `npm run test:validation` (`scripts/check-ficha-validation.mjs`, must exit `0`).

---

## 4. Key Architectural Patterns & Completed Features (Current State)

### Ficha Online (`src/pages/FichaOnline.jsx`, `src/components/ficha/FichaReviewModal.jsx`, `src/utils/fichaValidation.js`)
- **10-Step Paginated Wizard:** Renders 1 card per step (`Dados`, `Endereço`, `Contato`, `Emergência`, `Medidas`, `Admin`, `Pagamento`, `DRT`, `Foto`, `Termos`).
  - Sticky top progress bar displays concise mobile-safe header (`Etapa X de 10 • Y/10 (Z%)` on `< sm`, full title on `sm:+`) beside `ThemeToggle` without clipping.
  - All 10 category pills are horizontally scrollable (`auto-scrolled` on step change) with progressive lock (`maxVisitedStep` + `Lock` icon + `data-wizard-pill="locked"` for unvisited future steps) and 4 visual states (`active`, `completed` with `✓`, `pending`, `locked`).
  - Step footer: `← Voltar` (Steps 2–10), `Próximo →` (Steps 1–9, validates current step inline + toast + scrolls to first invalid field), and `REVISAR E ENVIAR FICHA` (Step 10, validates all 10 steps, auto-jumps to the first incomplete step with toast naming the section, or opens `FichaReviewModal`).
  - `currentStep` and `maxVisitedStep` are saved in `useFormDraft` and reset to `0` when confirming `ClearFormConfirmModal` (`Limpar`).
- **Masks, Validations & Field Fixes:**
  - **Letters-only names:** `sanitizeNameValue` / `validateNameField` (`Nome Artístico`, `Nome Completo`, `Cidade de Nascimento`, Emergency Contact `Nome`, `Titular PIX`, `Nome do Titular`).
  - **Duplicate Emergency Phone Validation:** `normalizePhoneForComparison` / `getEmergencyPhoneConflict` in `src/utils/fichaValidation.js` blocks emergency contacts from reusing the talent's own personal phone(s) or duplicating an earlier emergency contact's phone (covered by `npm run test:validation`).
  - **Dates & CEP:** No future dates on `birthDate`; changing `CEP` or `País` resets stale address fields.
  - **RG, CPF & Banking Masks:** `formatRgMask` / `validateRgField` (digits only, `maxLength={14}`, min 7 digits, supports 9-digit RG & 11-digit CIN), `formatCpfMask` / `validateCpfField`, `formatBankAgencyMask` (max 5 digits `0000-0`, `maxLength={6}`), `formatBankAccountMask` (max 12 digits `00000000-0`, `maxLength={14}`), `formatCpfCnpjMask` / `validateCpfCnpjField` (11-digit CPF or 14-digit CNPJ, `maxLength={18}`), `formatPhoneBR` (`(11) 11111-1111`).
  - Fixed `@` prefix input groups for `Instagram` and `TikTok`; conditional `Possui DRT?`; `ProfilePhotoEditorModal` (3:4 crop/zoom/rotate) returning a Web-optimized `File`; mandatory PIX + Bank Account + LGPD `bankingDataConsent` (`true` + `bankingDataConsentAt`).
  - **Detalhes de corpo Lock:** When any of the 6 rows is set to `Não`, its `Notas` input is strictly `disabled`, cleared to `''`, and styled as locked (`data-locked-input="true"`).
  - **Desktop Alignment:** `Manequim *` + `Letras | Números` toggle shares fixed `min-h-[28px]` header height with `Camisa *` and `Olhos *` so all three `<select>` inputs sit cleanly on one baseline.
- **Required vs. Optional Contract:** **ONLY 6 fields are optional:** `Complemento / Referência`, `Fatura como empresa`, `Inscrição Municipal`, `TikTok`, `Link`, and `Portfólio / Links`. Everything else is required (conditional sub-fields required only when parent is `Sim`).

### Data Standardizations Across App
- **Etnia:** `src/constants/ethnicityOptions.js` (re-exported by `src/data/talentFormOptions.js`) defines 9 canonical international PT-BR options with `labelEn` equivalents + `normalizeEthnicity()` mapping legacy PT-BR labels and old English slugs across `FichaOnline.jsx`, `FichaReviewModal.jsx`, `AddTalent.jsx`, `PersonalInfoForm.jsx`, `src/data/mockFilters.ts`, `src/utils/talentFilterUtils.js`, `TalentInfoTab.jsx`, `talentsService.js`, and `auditLogService.js`.
- **Detalhes de corpo:** `src/utils/bodyDetailsUtils.js` standardizes all 6 rows (`Cicatrizes`, `Tatuagem`, `Piercing`, `Marcas de Nascimento`, `Restrições Corporais`, `Restrições Alimentares`) as `Sim`/`Não` + `Notas` with legacy backwards compatibility.
- **Contatos de Emergência:** Unified `relacao`/`relation` field key and canonical `CONTACT_RELATION_OPTIONS` (`extractContactRelation` fallback) across `FichaOnline.jsx` (1–3 required), `AddTalent.jsx`, `PersonalInfoForm.jsx`, and `TalentInfoTab.jsx`.
- **Synced Fields:** `Cidade de Nascimento`, `Camisa`, `Tamanho do Cabelo`, `Tipo de Cabelo` match 1:1 between `FichaOnline.jsx` and internal edit forms.

### Media Separation & Overview Drawer
- **Tab Order (`TalentOverviewModal.jsx`):** `Info`, `Fotos`, `Polas`, `Compo`, `Registro`, followed by `Agenda`, `Atividades`, `Contratos`, `Vôos`, `Book`, `Snaps`, `Video`, `Docs`.
- **Strict Isolation:**
  - `Fotos` (`TalentPhotosManager.jsx`): Folder-based (`Portfolio`, `Não selecionadas`, custom folders) with direct `uploadMediaToR2` upload; excludes Polas, Registro, and Composites.
  - `Polas` (`TalentCuratedPolasTab.jsx`): Client-ready studio polas (`curatedPolas`, subtitle `"Polas prontas para clientes"`), completely decoupled from `CompoMake`.
  - `Compo` (`TalentCompositesTab.jsx`): Composites (`composites` / `compositeUrl` / `overview.compo`) created/exported on white paper backgrounds (`#FFFFFF`) in `CompoMakeEditor.jsx` + `src/utils/compositeExporter.js` (uploading `url` spread, `frontUrl`, and `backUrl` to R2 with `{ preset: 'composite' }`, maintaining 100% backward compatibility with legacy single-`url` entries). Includes 1-click `PDF` (2-page A5 Front/Back), `PNG`, and `JPG` export controls directly on each card, context menu, and Lightbox (`Spread | Frente | Verso` switcher), plus selection checkboxes and 30-day Trash interception (`moveMediaToTrash`).
- **CompoMake Studio (`CompoMakeModal.jsx`, `CompoMakeEditor.jsx`, `src/constants/compositeLayouts.js`, `src/utils/compositeMeasurements.js`):**
  - **Strict Talent Selection:** Creation in `CompoMakeModal` is blocked (`disabled={!selectedTalent}`) with inline/toast guardrails until a talent is explicitly selected (no `talents[0]` silent fallback), and the upward-opening `Layout do Composite` dropdown never overlaps footer buttons.
  - **5 Distinct Industry Layouts:** `editorial_classic` (5 slots), `high_fashion_minimal` (3 slots), `editorial_asymmetric` (4 slots), `commercial_grid` (6 slots), and `digitals_polaroid` (5 slots with toggleable `FRONT`/`PROFILE`/`3/4 VIEW`/`FULL BODY` captions) render dynamically across wireframes, editor, preview, and Canvas/PDF export.
  - **100% English Composite Card & Unit Conversion:** While all platform UI remains in PT-BR, every label (`HEIGHT`, `BUST`/`CHEST`, `WAIST`, `HIPS`, `WEIGHT`, `DRESS`/`SUIT`, `SHOES`, `EYES`, `HAIR`, `LANGUAGES`, `CATEGORY`) and translated value on the Composite Card is strictly English, with Metric (`cm / kg / EU`), Imperial (`ft/in / lbs / US`), Dual, and per-unit overrides.
  - **Dual-Page Branding:** `/evora_models.svg` is preloaded via SVG Blob URL and rendered centered at the top of BOTH Front and Back pages in previews and Canvas/PNG/JPG/PDF exports.
  - `Registro` (`TalentPolasTab.jsx`): Chronological weekly submissions from `/atualizar-polas`.
  - Supports Lightbox preview, bulk multi-selection, grid size toggles, and right-click / hover `⋯` context menus (`Enviar para ▸` / `Excluir`).

### 30-Day Media Trash (`Lixeira`)
- `src/services/mediaTrashService.js`, `src/context/MediaTrashContext.jsx`, `src/components/MediaTrashModal.jsx`.
- Real-time `media_trash` subscription in `src/App.jsx` with automatic 30-day purge (`purgeExpiredTrashMedia`) on load in `App.jsx`, `Dashboard.jsx`, `Talentos.jsx`, and `MediaTrashModal.jsx`.
- **Intercepted Deletions:** All photo/image deletions in `TalentPhotosManager.jsx` (`portfolio`), `TalentCuratedPolasTab.jsx` (`polas`), `TalentPolasTab.jsx` (`polas` / `registro`), `TalentCompositesTab.jsx` (`composites`), and `AddTalent.jsx` (`portfolio` / `polas` / `composites` / `profile` in edit mode) call `moveMediaToTrash` before updating `talents/{id}`, showing the 30-day Lixeira toast and logging via `auditLogService.js` (`media_trashed`, `media_restored`, `media_deleted_permanently`).
- **Folder UI (`MediaTrashModal.jsx`):** Level 1 groups trashed items by model (`talentId` / normalized `talentName`) with `SmartImage` 2x2 preview thumbnails, item count, expiration countdown, search, and `Esvaziar lixeira`. Level 2 shows per-model grid with `Restaurar`, `Excluir`, bulk actions, original album badge, attribution (`deletedBy • DD/MM/AAAA`), and Lightbox preview. Accessible from `Talentos.jsx` (`Lixeira` button) and `Header.jsx` (utility bar + mobile menu).

### Atualizar Polas (`src/pages/AtualizarPolas.jsx`)
- 4 weekly body measurements (`Peso`, `Busto / Tórax`, `Cintura`, `Quadril`) + 4 mannequin-guided slots (`Frente`, `Costas`, `Lado Esquerdo`, `Lado Direito`).
- Unified gender state from `?genero=` (with manual `Feminino | Masculino` fallback pill toggle) controlling `/guia_de_medição_masculino.jpeg` and `/guia_de_medição_feminino.jpeg` (with Lightbox zoom) plus gender-specific Pola photo instruction checklists.
- Submits to `talent_updates` with `status: 'pending'` and `source: 'ficha_polas_medidas'`.

### Audit Log & 24h Soft-Delete Quarantine
- `src/services/auditLogService.js`, `src/services/talentsService.js`, `src/pages/Dashboard.jsx`, `src/pages/Talentos.jsx`, `src/components/talents/TalentOverviewModal.jsx`.
- Deletions set `isDeleted: true`, `previousStatus`, `deletedAt`, `scheduledDeleteAt` (`+24h`), `deletedBy`, `deletionConfirmed: false`; `purgeExpiredDeletedTalents(talents)` deletes expired records automatically.
- `Dashboard.jsx` (`Últimas Atualizações do Elenco` + `Ver log completo` modal) uses `ActivityActionBadge.jsx` (`getActivityActionMeta`) to display semantic badges and opens `TalentOverviewModal` in Deletion Review Mode (`Cancelar exclusão` restores; `Confirmar exclusão` is strictly restricted to Admin users via `useAuth().isAdmin`, opening an irreversible confirmation modal requiring typed `excluir` that calls `permanentlyDeleteTalent(talent)` to immediately `deleteDoc` from `talents/{id}`, clean up pending `talent_updates`, and log `talent_purged` with `"{actorName} realizou a exclusão do sistema"`). Non-admin bookers see `Confirmar exclusão` locked with a `Lock` icon + 24h notice, and `purgeExpiredDeletedTalents` only executes in Admin sessions.
- **Role Resolution (`src/utils/roleUtils.js` & `src/context/AuthContext.jsx`):** `isAdmin` resolves fail-closed from Firebase Auth custom claims (`admin === true` or `role`) or `users/{uid}.role` (`admin`, `administrador`, `owner`, case-insensitive). `MyAccount.jsx` locks `role` editing for non-admins and `firestore.rules` enforces `allow delete: if isAdmin()` on `talents` and prevents role self-escalation on `users/{userId}`. Clicking logs of already-purged talents shows a safe info toast without opening a broken modal.

### Pending Tasks Visibility
- `src/context/PendingActionsContext.jsx` + `src/App.jsx`: real-time Firestore subscription excluding `isDeleted === true`.
- `src/components/Header.jsx`: live amber counter badge (`standByCount + pendingPolasCount`) on the `Talentos` nav item (desktop & mobile), hidden when `0`.
- `src/pages/Talentos.jsx`, `TalentCard.jsx`, `TalentList.jsx`, `PendingUpdatesModal.jsx`: amber Pending Action Banner (hidden when clear), clickable highlighted `Stand by` KPI, photo bottom-left badges (`AGUARDANDO APROVAÇÃO` / `POLAS PENDENTES`), `Pendências primeiro` default priority sort, list-view amber borders/pills, and smart drawer tab routing (`Registro` with `Revisar Polas` banner for pending Polas; `Info` with 1-click `Tornar Ativo` banner for `Stand by`).

### Single & Batch Invite System (`Convite Único / Em Lote` / `talent_invites`)
- `src/services/talentInvitesService.js`, `src/components/talent-form/OnlineInfosheetModal.jsx`, `src/pages/FichaOnline.jsx`, `src/services/talentsService.js`, `src/components/talents/TalentInfoTab.jsx`, `firestore.rules`.
- `/ficha-online` requires a valid `?convite=<token>` query parameter generated by an authenticated booker/admin via `OnlineInfosheetModal` (`Gerar Convite`, presets `1, 5, 10, 20, 50` or custom `maxUses` `1..200`, `24 horas` / `48 horas` / `7 dias`, optional `batchLabel` when `maxUses > 1`, optional `expectedEmail`). Uninvited, exhausted/used, expired, or revoked tokens render a monochrome blocked screen without loading any form steps, draft bar, or photo uploader.
- **Zero-PII & Timestamp Guardrails:** `talent_invites/{token}` uses a 24-char cryptographically random URL-safe token (`crypto.getRandomValues`), stores zero PII (only `recipientName`, `batchLabel`, `maxUses`, `usesCount`, optional `expectedEmail`, `agencyUnit`, `status`, `createdAt`, `expiresAt`, `createdBy`, `usedAt`, `lastUsedAt`, `usedByTalentId`, `submittedName`), and stores `expiresAt` as a Firestore `Timestamp` so `firestore.rules` enforces `expiresAt > request.time` server-side (`allow get: if true`, `allow list: if request.auth != null`).
- **Atomic `writeBatch` & Quota Enforcement:** `createPublicTalentFromFichaOnline` re-validates quota pre-upload and pre-commit, then uses `writeBatch(db)` to create `talents/{newId}` and atomically increment `usesCount` (`increment(1)`) on `talent_invites/{token}`, transitioning `status` to `'active'` while `usesCount + 1 < maxUses` and `'used'` once `(usesCount + 1) >= maxUses` — enforced by `isInviteUpdateValid(...)` with `get()` + `getAfter()` in `firestore.rules` (legacy docs without `maxUses` default to `1`). `hasInviteNameMismatch(recipientName, submittedName)` flags possible forwarded links on single-use (`maxUses === 1`) invites only. Active batch invites expose `0/20 usados` progress and `Encerrar link` early revocation in `OnlineInfosheetModal`.

### Client Casting Packages (`Pacotes` / `packages/{token}`)
- `src/services/packagesService.js`, `src/pages/Pacotes.jsx`, `src/pages/PacotePublico.jsx`, `src/components/packages/CreateOrAddPackageModal.jsx`, `src/components/packages/PackageEvaluationModal.jsx`, `firestore.rules`.
- **Zero-PII Snapshots:** Public `packages/{token}` documents (`allow get: if true`, `allow list: if request.auth != null`) store only `talentId`, `nomeArtistico`, `codigo`, `coverPhoto`, public casting `measurements`, and `mediaItems` filtered strictly by package type:
  - `COMPO`: Composites (`composites` / `overview.compo`, with `frontUrl`/`backUrl`/`url`).
  - `MODELS`: Non-trashed portfolio photos (`collectTalentPhotos` from `Fotos`).
  - `POLA`: Strictly `curatedPolas` (`extractCuratedPolas` — `"Polas prontas para clientes"` / Estúdio).
- **Entry Points:** `Talentos.jsx` `Ações` menu (`Criar pacote com seleção` / `Incluir em pacote existente` requiring >= 1 selected talent), `TalentOverviewModal.jsx` footer (`Pacotes`), and `/pacotes` (`+ Novo pacote`).
- **Public Client Flow (`/pacote/:token`):** Displays a ~1.4s dark `#09090B` splash intro with `/Management.svg`, then `/evora_models.svg` header, read-only per-model folders + lightbox, and a sticky selection bar calling `submitClientPackageSelection` (updating only `status: 'client_responded'`, `needsBookerReview: true`, `clientSelection`, `updatedAt`).
- **Booker Review (`Dashboard.jsx`):** Subscribes to `needsBookerReview === true` (excluding `isDeleted === true`) inside `Pendências & Avaliações` under `Avaliação de Pacotes`, opening `PackageEvaluationModal` (`Marcar como revisado`).
- **15-Day Package Trash (`Lixeira`) & Admin-Only Permanent Delete:**
  - `movePackageToTrash` sets `isDeleted: true`, `deletedAt`, `trashExpiresAt` (+15 days), `deletedBy`, `deletedByUid`, `needsBookerReview: false`, and logs `package_trashed` (dashed Rose `Lixeira` pill).
  - Trashed packages are immediately blocked on `/pacote/:token` (`PacotePublico.jsx` renders `"Package unavailable"` and `firestore.rules` blocks client updates when `resource.data.isDeleted == true`), and excluded from active lists (`Pacotes.jsx`, `CreateOrAddPackageModal.jsx`, `Dashboard.jsx`).
  - `restorePackageFromTrash` clears trash fields and logs `package_restored` (Emerald `Restaurado` pill).
  - `permanentlyDeletePackage` and `purgeExpiredPackages` are strictly Admin-only (`verifyCurrentUserIsAdmin()` + `allow delete: if isAdmin()` in `firestore.rules`), requiring typed `excluir` in `Pacotes.jsx` and logging `package_purged` / `package_expired` (solid Red `Exclusão definitiva` pill).

---

## 5. Exact Stopping Point & Next Steps

- **Just Completed & Verified:**
  - Upgraded **Convites da Ficha Online (`talent_invites`)** to support configurable single & batch submission quotas (`maxUses` `1..200`, presets `1, 5, 10, 20, 50`, optional `batchLabel`, `0/20 usados` / `Esgotado` badges, `Encerrar link` early revocation), atomic `increment(1)` `writeBatch` enforcement in `talentsService.js` and `isInviteUpdateValid(...)` in `firestore.rules`, and graceful exhaustion handling in `FichaOnline.jsx`.
  - Upgraded **Pacotes** deletion to a 15-day recoverable Trash (`Lixeira`) with Admin-only irreversible permanent deletion, `activity_logs` semantic badges (`package_trashed`, `package_restored`, `package_purged`, `package_expired`), immediate `/pacote/:token` blocking for trashed packages, and `allow delete: if isAdmin()` / `isDeleted != true` client-update guard in `firestore.rules`.
- **Deployment Note:**
  - Always deploy `firestore.rules` to Firebase (`firebase deploy --only firestore:rules` or via Firebase Console) whenever rules are updated so production matches local rules.
- **Future Backlog (Not Implemented Yet):**
  - Recurring Pola reminders (1-click reminder queue or WhatsApp API integration).
  - Enabling the remaining modules gated behind `LAUNCH_ENABLED_MODULES` / `ComingSoon.jsx`.
