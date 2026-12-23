import { CATEGORY_LABELS, examLabel } from '../../../shared/constants/academy.js';
import { SEASONAL_EVENTS, COSMETIC_CATALOG } from '../../../shared/constants/worldData.js';
import type {
  SeasonalEventId,
  TypingQuestion,
  UserRole,
} from '../../../shared/types/index.js';
import { escapeHtml, hasRolePermission } from '../../../shared/utils/security.js';
import { soundManager } from '../audio/soundManager.js';
import { apiClient } from '../services/apiClient.js';

type AdminTab = 'classes' | 'questions' | 'operations';

export interface AdminDashboardCallbacks {
  onExitToLobby: () => void;
}

export class AdminDashboardController {
  private overlay: HTMLElement;
  private cb: AdminDashboardCallbacks;

  private tab: AdminTab = 'classes';
  private selectedClassId: string | null = null;
  private message = '';
  private errorMsg = '';
  private reissued: { accountCode: string; newPassword: string } | null = null;
  private editingQuestionId: string | null = null;

  constructor(overlay: HTMLElement, callbacks: AdminDashboardCallbacks) {
    this.overlay = overlay;
    this.cb = callbacks;
  }

  public open(): void {
    this.message = '';
    this.errorMsg = '';
    this.reissued = null;
    this.editingQuestionId = null;
    this.render();
  }

  public render(): void {
    const activeUser = apiClient.getActiveUser();
    const role: UserRole = activeUser?.role ?? 'PLAYER';
    const isAdminOrOwner = hasRolePermission(role, 'ADMIN');

    if (!hasRolePermission(role, 'TEACHER')) {
      this.overlay.innerHTML = `
        <div class="lobby-shell" style="max-width:600px;">
          <div class="rpg-panel interactive" style="padding:20px; text-align:center;">
            <h2 style="color:#fb7185; margin-bottom:10px;">⛔ アクセス権限がありません</h2>
            <p style="font-size:13px; color:#cbd5e1; margin-bottom:14px;">/admin は TEACHER / MODERATOR / ADMIN / OWNER 専用です。</p>
            <button class="rpg-btn rpg-btn-secondary" id="btn-adm-back">ロビーへ戻る</button>
          </div>
        </div>
      `;
      this.overlay.querySelector('#btn-adm-back')?.addEventListener('click', async () => this.cb.onExitToLobby());
      return;
    }

    this.overlay.innerHTML = `
      <div class="lobby-shell" style="max-width:1080px;">
        <header class="rpg-panel top-hud interactive">
          <div style="display:flex; align-items:center; gap:10px;">
            <button class="rpg-btn rpg-btn-secondary" id="btn-adm-back" style="min-height:34px; padding:5px 12px; font-size:12px;">◀ ロビーへ戻る</button>
            <span class="pixel-title" style="font-size:16px; color:#fde047;">🏫 /admin 学校・運営管理ダッシュボード</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
            <span class="hud-stat-pill" style="color:#7dd3fc;">権限: ${escapeHtml(role)}</span>
            <button class="rpg-btn ${this.tab === 'classes' ? '' : 'rpg-btn-secondary'}" data-adm-tab="classes" style="min-height:34px; font-size:12px;">👩‍🎓 クラス＆生徒</button>
            <button class="rpg-btn ${this.tab === 'questions' ? '' : 'rpg-btn-secondary'}" data-adm-tab="questions" style="min-height:34px; font-size:12px;">📝 問題バンク</button>
            <button class="rpg-btn ${this.tab === 'operations' ? '' : 'rpg-btn-secondary'}" data-adm-tab="operations" style="min-height:34px; font-size:12px;">📢 運営・メンテ</button>
          </div>
        </header>

        ${this.message ? `<div class="rpg-panel interactive" style="padding:9px 14px; border-color:#34d399; color:#a7f3d0; font-size:13px;">${escapeHtml(this.message)}</div>` : ''}
        ${this.errorMsg ? `<div class="error-banner interactive">${escapeHtml(this.errorMsg)}</div>` : ''}
        ${
          this.reissued
            ? `
          <div class="rpg-panel interactive" style="padding:12px 14px; border-color:#fde047;">
            <div style="font-size:13px; color:#fde047; font-weight:700;">🔑 パスワードを再発行しました（18文字・一度のみ表示）</div>
            <div style="font-family:monospace; font-size:15px; margin-top:4px; color:#ffffff;">
              ID: ${escapeHtml(this.reissued.accountCode)} ／ PASS: <strong style="color:#fde047;">${escapeHtml(this.reissued.newPassword)}</strong>
            </div>
          </div>
        `
            : ''
        }

        ${
          this.tab === 'classes'
            ? this.renderClassesTab(isAdminOrOwner)
            : this.tab === 'questions'
              ? this.renderQuestionsTab()
              : this.renderOperationsTab()
        }
      </div>
    `;

    this.bindEvents();
  }

  private renderClassesTab(isAdminOrOwner: boolean): string {
    const classes = apiClient.listClasses();
    if (!this.selectedClassId && classes.length > 0) {
      this.selectedClassId = classes[0].id;
    }
    const members = this.selectedClassId ? apiClient.getClassMembers(this.selectedClassId) : [];
    const learners=members.filter(m=>m.role==='PLAYER');
    const measured=learners.filter(m=>(m.measuredSessions??m.totalSessions)>0);
    const mean=(key:'avgCpm'|'avgAccuracy')=>measured.length ? (measured.reduce((sum,m)=>sum+(m[key]??0),0)/measured.length).toFixed(1) : '—';
    const minutes=Math.round(learners.reduce((sum,m)=>sum+(m.totalPracticeSec??0),0)/60);

    return `
      <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr)); gap:12px;">
        <div class="rpg-panel interactive" style="padding:14px;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">➕ クラス作成（クラスID自動発行）</h3>
          <form id="adm-create-class" style="display:flex; flex-direction:column; gap:8px;">
            <input class="form-input" id="adm-cls-name" placeholder="クラス名（例: 2年B組）" />
            <input class="form-input" id="adm-cls-school" placeholder="学校名（例: さくら中学校）" />
            <button type="submit" class="rpg-btn rpg-btn-emerald">クラスIDを発行する</button>
          </form>

          <h3 style="margin-top:16px">生徒をクラスに割り当て</h3><form id="adm-assign-student" class="tw-settings"><input class="form-input" id="assign-account" placeholder="生徒のアカウントID" required><select class="form-input" id="assign-class" required>${classes.filter(c=>c.isActive).map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`).join('')}</select><button class="rpg-btn" ${classes.some(c=>c.isActive)?'':'disabled'}>クラスへ追加・移動</button></form>
          ${isAdminOrOwner?`<h3 style="margin-top:16px">全アカウント検索</h3><form id="adm-account-search" class="tw-settings"><input class="form-input" id="account-search" placeholder="表示名・アカウントIDの一部" required><button class="rpg-btn">検索</button></form><div id="account-search-result"></div><h3 style="margin-top:16px">個別セーブ復元</h3><form id="adm-backup-find" class="tw-settings"><input class="form-input" id="backup-account" placeholder="対象のアカウントID" required><button class="rpg-btn">バックアップを検索</button></form><div id="backup-result"></div>`:''}
          <h3 style="font-size:15px; color:#fde047; margin:16px 0 8px;">📋 発行済みクラス一覧</h3>
          <div style="display:flex; flex-direction:column; gap:8px;">
            ${classes
              .map(
                (c) => `
              <div style="background:rgba(15,23,42,0.85); border:2px solid ${c.id === this.selectedClassId ? '#38bdf8' : '#475569'}; border-radius:6px; padding:9px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div>
                  <div style="font-weight:700; font-size:13px;">${escapeHtml(c.name)} <span style="color:#fde047; font-family:monospace;">(${escapeHtml(c.classCode)})</span></div>
                  <div style="font-size:11px; color:#94a3b8;">${escapeHtml(c.schoolName)} ／ 生徒 ${c.memberCount}名 ／ ${c.isActive ? '有効' : '無効'}</div>
                </div>
                <div style="display:flex; gap:6px;">
                  <button class="chip-btn" data-adm-sel-cls="${c.id}">生徒</button>
                  <button class="chip-btn" data-adm-tog-cls="${c.id}" style="border-color:#fb7185; color:#fecdd3;">${c.isActive ? '無効化' : '有効化'}</button>
                </div>
              </div>
            `,
              )
              .join('')}
          </div>
        </div>

        <div class="rpg-panel interactive" style="padding:14px;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">学習管理・生徒の成績</h3>
          <div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px;font-size:13px;">
            <span>平均正答率 ${mean('avgAccuracy')}${measured.length?'%':''}</span><span>平均速度 ${mean('avgCpm')} CPM</span><span>総練習時間 ${minutes}分</span><span>練習済み ${measured.length}/${learners.length}人</span>
            <button class="chip-btn" id="adm-refresh-grades">最新の成績を取得</button>
          </div>
          <p style="font-size:11px;color:#94a3b8;">道場・ゲームセンターの計測結果。平均は練習済みの生徒の平均。履歴は更新後の直近50件。</p>
          <div style="overflow-x:auto;"><table class="rpg-table">
            <thead>
              <tr>
                <th>生徒 / 状態</th>
                <th>ID</th>
                <th>最高/平均速度</th>
                <th>平均正答率 / 回数</th>
                <th>練習時間 / 履歴</th>
                <th>苦手キー</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              ${
                members.length > 0
                  ? members
                      .map((m) => {
                        const weakStr = Object.entries(m.weakKeys ?? {})
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 3)
                          .map(([k]) => k.toUpperCase())
                          .join(',');
                        return `
                      <tr>
                        <td>
                          <strong>${escapeHtml(m.displayName)}</strong> (Lv.${m.level})<div>検定: ${examLabel(m.examRank)}</div>
                          <div style="font-size:10px; color:${m.isActive !== false ? '#4ade80' : '#fb7185'};">${m.role} / ${m.isActive !== false ? '有効' : '停止中'}</div>
                        </td>
                        <td style="font-family:monospace; font-size:11px;">${escapeHtml(m.accountCode)}</td>
                        <td style="color:#38bdf8;">${m.bestCpm} / ${m.avgCpm ?? 0}</td>
                        <td style="color:#4ade80;">${(m.measuredSessions??m.totalSessions)>0?m.avgAccuracy+'%':'未計測'} (${m.measuredSessions??m.totalSessions}回)</td>
                        <td style="min-width:140px;">${Math.round((m.totalPracticeSec??0)/60)}分
                          <details><summary>成績履歴</summary>${(m.recentSessions??[]).length?(m.recentSessions??[]).map(r=>`<div style="font-size:11px;margin:5px 0;">${escapeHtml(new Date(r.createdAt).toLocaleString('ja-JP'))} / ${escapeHtml(r.mode)}<br>${r.cpm} CPM・${r.accuracy}%・${r.completedWords}問・${Math.round(r.durationMs/1000)}秒</div>`).join(''):'履歴なし（更新後に記録）'}</details>
                          <div style="font-size:10px;color:#94a3b8;">最終: ${m.recentSessions?.[0]?escapeHtml(new Date(m.recentSessions[0].createdAt).toLocaleString('ja-JP')):'未記録'}</div>
                        </td>
                        <td style="color:#fb7185; font-size:11px;">${weakStr || 'なし'}<details><summary>キー別正答率</summary>${Object.entries(m.keyStats??{}).sort((a,b)=>a[0].localeCompare(b[0])).map(([k,v])=>`<div>${escapeHtml(k.toUpperCase())}: ${Math.round(v.hits/Math.max(1,v.hits+v.misses)*100)}% (${v.hits+v.misses}回)</div>`).join('')||'未計測'}</details></td>
                        <td style="display:flex; gap:4px; flex-wrap:wrap;">
                          <button class="chip-btn" data-adm-reissue="${m.userId}">PW再発行</button>
                          <button class="chip-btn" data-adm-tog-user="${m.userId}" style="border-color:#fb7185; color:#fecdd3;">${m.isActive !== false ? '停止' : '復帰'}</button>
                          ${
                            isAdminOrOwner
                              ? `<button class="chip-btn" data-adm-role="${m.userId}" data-cur-role="${m.role}">権限切替</button>`
                              : ''
                          }
                        </td>
                      </tr>
                    `;
                      })
                      .join('')
                  : `<tr><td colspan="7" style="color:#94a3b8;">生徒がいません。</td></tr>`
              }
            </tbody>
          </table></div>
        </div>
      </div>
    `;
  }

  private renderQuestionsTab(): string {
    const questions = apiClient.listAllQuestions();
    const editing = this.editingQuestionId
      ? questions.find((q) => q.id === this.editingQuestionId) ?? null
      : null;

    return `
      <div style="display:grid; grid-template-columns:1fr 1.4fr; gap:12px;">
        <div class="rpg-panel interactive" style="padding:14px;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">
            ${editing ? '✏ 問題を編集' : '➕ 新しいタイピング問題を追加'}
          </h3>
          <form id="adm-question-form" style="display:flex; flex-direction:column; gap:8px;">
            <input class="form-input" id="adm-q-display" placeholder="表示文（例: 天空の城をめざせ）" value="${editing ? escapeHtml(editing.display) : ''}" />
            <input class="form-input" id="adm-q-reading" placeholder="よみがな（ひらがな: てんくうのしろをめざせ）" value="${editing ? escapeHtml(editing.reading) : ''}" />
            <select class="form-input" id="adm-q-cat">
              ${(['BASIC', 'RPG', 'SCHOOL', 'PROVERB', 'SEASON', 'GEOGRAPHY', 'FOOD', 'DAILY', 'SCIENCE', 'SOCIAL', 'TECH'] as const)
                .map(
                  (c) => `<option value="${c}" ${editing?.category === c ? 'selected' : ''}>${CATEGORY_LABELS[c]}</option>`,
                )
                .join('')}
            </select>
            <select class="form-input" id="adm-q-diff">
              <option value="1" ${editing?.difficulty === 1 ? 'selected' : ''}>難易度 1（初級）</option>
              <option value="2" ${!editing || editing.difficulty === 2 ? 'selected' : ''}>難易度 2（中級）</option>
              <option value="3" ${editing?.difficulty === 3 ? 'selected' : ''}>難易度 3（上級）</option>
            </select>
            <div style="display:flex; gap:8px;">
              <button type="submit" class="rpg-btn rpg-btn-emerald" style="flex:1;">${editing ? '更新を保存' : '問題バンクに追加'}</button>
              ${editing ? `<button type="button" class="rpg-btn rpg-btn-secondary" id="adm-q-cancel">キャンセル</button>` : ''}
            </div>
          </form>
        </div>

        <div class="rpg-panel interactive" style="padding:14px; max-height:460px; overflow-y:auto;">
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">📚 登録済み問題一覧（${questions.length}問）</h3>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${questions
              .map(
                (q) => `
              <div style="background:rgba(15,23,42,0.85); border:1px solid #475569; border-radius:6px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div>
                  <div style="font-weight:700; font-size:13px;">${escapeHtml(q.display)} <span style="font-size:11px; color:#7dd3fc;">[${q.category}/Lv${q.difficulty}]</span></div>
                  <div style="font-size:11px; color:#94a3b8;">${escapeHtml(q.reading)}</div>
                </div>
                <div style="display:flex; gap:4px;">
                  <button class="chip-btn" data-adm-edit-q="${q.id}">編集</button>
                  <button class="chip-btn" data-adm-del-q="${q.id}" style="border-color:#fb7185; color:#fecdd3;">削除</button>
                </div>
              </div>
            `,
              )
              .join('')}
          </div>
        </div>
      </div>
    `;
  }

  private renderOperationsTab(): string {
    const announcements = apiClient.listAnnouncements();
    const maint = apiClient.getMaintenanceState();
    const activeEvent = apiClient.getActiveEvent();

    return `
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
        <div class="rpg-panel interactive" style="padding:14px;">
          ${hasRolePermission(apiClient.getActiveUser()?.role??'PLAYER','ADMIN')?`<h3 style="font-size:15px;color:#fde047">アイテムプレゼント</h3><form id="adm-gift-form" style="display:grid;gap:8px;margin:10px 0 20px"><input required class="form-input" id="gift-account" placeholder="対象のアカウントID"><select class="form-input" id="gift-item">${apiClient.getCosmetics().map(it=>`<option value="${it.id}">${escapeHtml(it.nameJa)} (${it.category}${it.giftOnly?' / 専用':''})</option>`).join('')}</select><button class="rpg-btn rpg-btn-emerald" type="submit">プレゼントする</button></form>`:''}
          ${hasRolePermission(apiClient.getActiveUser()?.role??'PLAYER','ADMIN')?`<details open><summary>一斉配布・限定アイテム・授業・大会</summary><form id="bulk-gift" class="tw-settings"><select class="form-input" id="bulk-scope"><option value="ALL">全員（管理可能なアカウント）</option>${apiClient.listClasses().map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('')}</select><select id="bulk-item" class="form-input">${apiClient.getCosmetics().map(c=>`<option value="${c.id}">${escapeHtml(c.nameJa)}</option>`).join('')}</select><button class="rpg-btn">一斉プレゼント</button></form><form id="custom-cosmetic" class="tw-settings"><select id="custom-cat" class="form-input"><option>SKIN</option><option>PET</option><option>TITLE</option></select><input id="custom-name" class="form-input" required maxlength="32" placeholder="限定アイテム名"><input id="custom-color" type="color" value="#80b69a"><input id="custom-desc" class="form-input" maxlength="100" placeholder="説明"><button class="rpg-btn">限定アイテムを登録</button></form><button class="rpg-btn" id="school-toggle">授業モード ${apiClient.getSchoolSetting()?'解除':'開始'}</button><form id="typing-event" class="tw-settings"><input id="event-name" class="form-input" required maxlength="50" placeholder="大会名"><label>目標CPM<input id="event-target" type="number" min="10" max="1200" value="150" required></label><label>開催時間（分）<input id="event-minutes" type="number" min="1" max="10080" value="60" required></label><button class="rpg-btn">検定大会を開催</button></form><details><summary>配布履歴（最大500件）</summary>${apiClient.getGiftHistory().slice(0,100).map(g=>`<div>${escapeHtml(g.at)} ${escapeHtml(g.actor)} → ${escapeHtml(g.recipient)}：${escapeHtml(apiClient.getCosmetics().find(c=>c.id===g.itemId)?.nameJa??g.itemId)}</div>`).join('')||'履歴なし'}</details></details>`:''}
          <h3 style="font-size:15px; color:#fde047; margin-bottom:10px;">📢 お知らせ管理</h3>
          <form id="adm-notice-form" style="display:flex; flex-direction:column; gap:8px; margin-bottom:12px;">
            <input class="form-input" id="adm-n-title" placeholder="お知らせタイトル" />
            <input class="form-input" id="adm-n-body" placeholder="本文（ロビーに表示されます）" />
            <select class="form-input" id="adm-n-cat">
              <option value="INFO">INFO</option>
              <option value="EVENT">EVENT</option>
              <option value="UPDATE">UPDATE</option>
              <option value="MAINTENANCE">MAINTENANCE</option>
            </select>
            <button type="submit" class="rpg-btn rpg-btn-sky">お知らせを公開</button>
          </form>

          <div style="display:flex; flex-direction:column; gap:6px;">
            ${announcements
              .map(
                (a) => `
              <div style="background:rgba(15,23,42,0.85); border:1px solid #475569; border-radius:6px; padding:8px; display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <div style="font-size:12px;"><strong>[${escapeHtml(a.category)}] ${escapeHtml(a.title)}</strong></div>
                <button class="chip-btn" data-adm-del-ann="${a.id}" style="border-color:#fb7185; color:#fecdd3;">削除</button>
              </div>
            `,
              )
              .join('')}
          </div>
        </div>

        <div class="rpg-panel interactive" style="padding:14px; display:flex; flex-direction:column; gap:14px;">
          <div>
            <h3 style="font-size:15px; color:#fde047; margin-bottom:8px;">🛠 メンテナンスモード制御</h3>
            <p style="font-size:12px">開始すると全プレイヤーのゲームが停止し、対戦ルームは閉鎖されます。</p>
            <form id="adm-maint-form" style="display:flex; flex-direction:column; gap:8px;">
              <input class="form-input" id="adm-maint-msg" value="${escapeHtml(maint.message)}" />
              <button type="submit" class="rpg-btn ${maint.enabled ? 'rpg-btn-emerald' : 'rpg-btn-danger'}">
                ${maint.enabled ? '🟢 メンテナンス解除する' : '🔴 メンテナンスを開始（全プレイ停止）'}
              </button>
            </form>
          </div>

          ${hasRolePermission(apiClient.getActiveUser()?.role??'PLAYER','ADMIN')?`<div>
            <h3 style="font-size:15px;color:#fde047;margin-bottom:8px">全プレイヤーの再読み込み</h3>
            <p style="font-size:12px">ログイン中の全端末を再読み込みします。進行中のゲーム・未保存の成績は中断され、ルームは閉鎖されます。</p>
            <button class="rpg-btn rpg-btn-danger" id="adm-global-reload">全員を強制再読み込み</button>
          </div>`:''}
          <div>
            <h3 style="font-size:15px; color:#fde047; margin-bottom:8px;">🎪 開催中シーズンイベント切替（PHASE 6）</h3>
            <div style="display:flex; flex-direction:column; gap:6px;">
              ${SEASONAL_EVENTS.map(
                (ev) => `
                <button class="rpg-btn ${ev.id === activeEvent.id ? '' : 'rpg-btn-secondary'}" data-adm-set-evt="${ev.id}" style="justify-content:space-between; font-size:12px;">
                  <span>${escapeHtml(ev.badge)}：${escapeHtml(ev.title)}</span>
                  <span>${ev.id === activeEvent.id ? '開催中 ✔' : '切替'}</span>
                </button>
              `,
              ).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private bindEvents(): void {
    const val=(id:string)=>this.overlay.querySelector<HTMLInputElement|HTMLSelectElement>('#'+id)?.value??'';const run=async(fn:()=>Promise<unknown>)=>{try{const n=await fn();this.message=typeof n==='number'?n+'人に配布しました。':'更新しました。';this.errorMsg='';}catch(e){this.errorMsg=e instanceof Error?e.message:'操作に失敗しました';}this.render();};
    this.overlay.querySelector('#bulk-gift')?.addEventListener('submit',e=>{e.preventDefault();if(window.confirm('選択した対象に一斉配布しますか？'))void run(()=>apiClient.bulkGift(val('bulk-scope'),val('bulk-item')));});
    this.overlay.querySelector('#custom-cosmetic')?.addEventListener('submit',e=>{e.preventDefault();void run(()=>apiClient.createCosmetic(val('custom-cat'),val('custom-name'),val('custom-color'),val('custom-desc')));});
    this.overlay.querySelector('#school-toggle')?.addEventListener('click',()=>{if(window.confirm('授業モードを切り替えますか？'))void run(()=>apiClient.setSchoolMode(!apiClient.getSchoolSetting()));});
    this.overlay.querySelector('#typing-event')?.addEventListener('submit',e=>{e.preventDefault();if(window.confirm('現在の大会を置き換えて開催しますか？'))void run(()=>apiClient.createTypingEvent(val('event-name'),Number(val('event-target')),Number(val('event-minutes'))));});
    this.overlay.querySelector('#adm-gift-form')?.addEventListener('submit',async e=>{e.preventDefault();const account=this.overlay.querySelector<HTMLInputElement>('#gift-account')?.value??'';const item=this.overlay.querySelector<HTMLSelectElement>('#gift-item')?.value??'';if(!window.confirm(account+' に選択したアイテムを贈りますか？'))return;try{const r=await apiClient.giftCosmetic(account,item);this.message=r.alreadyOwned?r.recipient+' は既に所持しています。':r.recipient+' に '+r.name+' を贈りました。';this.errorMsg='';}catch(err){this.errorMsg=err instanceof Error?err.message:'プレゼントに失敗しました。';}this.render();});
    this.overlay.querySelector('#btn-adm-back')?.addEventListener('click', async () => {
      soundManager.playSfx('btn_click');
      this.cb.onExitToLobby();
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adm-tab]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        soundManager.playSfx('btn_click');
        this.tab = btn.dataset.admTab as AdminTab;
        this.errorMsg = '';
        this.render();
      });
    });

    this.overlay.querySelector('#adm-refresh-grades')?.addEventListener('click',async()=>{try{await apiClient.refresh();this.message='最新の成績を取得しました。';this.errorMsg='';}catch(err){this.errorMsg=err instanceof Error?err.message:'取得できませんでした。';}this.render();});
    this.overlay.querySelector('#adm-assign-student')?.addEventListener('submit',async e=>{e.preventDefault();const account=this.overlay.querySelector<HTMLInputElement>('#assign-account')!.value;const cls=this.overlay.querySelector<HTMLSelectElement>('#assign-class')!.value;if(!confirm('このアカウントを選択したクラスに割り当てますか？'))return;try{const name=await apiClient.assignStudent(account,cls);this.selectedClassId=cls;this.message=name+' をクラスに割り当てました。';this.errorMsg='';}catch(err){this.errorMsg=err instanceof Error?err.message:'割り当て失敗';}this.render();});
    this.overlay.querySelector('#adm-account-search')?.addEventListener('submit',async e=>{e.preventDefault();const out=this.overlay.querySelector<HTMLElement>('#account-search-result')!;try{const users=await apiClient.findAccounts(this.overlay.querySelector<HTMLInputElement>('#account-search')!.value);out.innerHTML=users.map(u=>`<div class="tw-settings"><span>${escapeHtml(u.displayName)} Lv.${u.level} ／ 装備 ${u.gear}個 ／ ${escapeHtml(u.accountCode)} ／ ${escapeHtml(u.className??'未所属')}</span><button class="chip-btn" data-find-backup="${escapeHtml(u.accountCode)}">IDを復元欄に入力</button><button class="chip-btn" data-find-reissue="${escapeHtml(u.userId)}">PW再発行</button></div>`).join('')||'該当なし';out.querySelectorAll<HTMLButtonElement>('[data-find-backup]').forEach(b=>b.addEventListener('click',()=>{this.overlay.querySelector<HTMLInputElement>('#backup-account')!.value=b.dataset.findBackup!;this.overlay.querySelector<HTMLInputElement>('#assign-account')!.value=b.dataset.findBackup!;}));out.querySelectorAll<HTMLButtonElement>('[data-find-reissue]').forEach(b=>b.addEventListener('click',async()=>{if(!confirm('このアカウントのパスワードを再発行しますか？'))return;try{this.reissued=await apiClient.reissueStudentPassword(b.dataset.findReissue!);this.message='パスワードを再発行しました。';this.render();}catch(err){out.textContent=String(err);}}));}catch(err){out.textContent=String(err);}});
    this.overlay.querySelector('#adm-backup-find')?.addEventListener('submit',async e=>{e.preventDefault();const account=this.overlay.querySelector<HTMLInputElement>('#backup-account')!.value.trim();const out=this.overlay.querySelector<HTMLElement>('#backup-result')!;out.textContent='検索中…';try{const rows=await apiClient.listPlayerBackups(account);out.innerHTML=rows.map(b=>`<div class="tw-settings"><span>${escapeHtml(new Date(b.createdAt).toLocaleString('ja-JP'))} ／ ${escapeHtml(b.name)} Lv.${b.level} ／ 装備 ${b.gear}個</span><button class="rpg-btn" data-backup="${escapeHtml(b.id)}">この時点に復元</button></div>`).join('')||'バックアップなし';out.querySelectorAll<HTMLButtonElement>('[data-backup]').forEach(btn=>btn.addEventListener('click',async()=>{if(!confirm('このプレイヤーのレベル・成績・装備等を選択時点へ戻します。現在のデータもバックアップします。実行しますか？'))return;btn.disabled=true;try{await apiClient.restorePlayerBackup(account,btn.dataset.backup!);this.message='個別セーブを復元しました。';this.errorMsg='';this.render();}catch(err){out.textContent=err instanceof Error?err.message:'復元失敗';}}));}catch(err){out.textContent=err instanceof Error?err.message:'検索失敗';}});
    this.overlay.querySelector('#adm-create-class')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      soundManager.playSfx('btn_click');
      const name = this.overlay.querySelector<HTMLInputElement>('#adm-cls-name')?.value || '';
      const school = this.overlay.querySelector<HTMLInputElement>('#adm-cls-school')?.value || '';
      try {
        const created = await apiClient.createClass(name, school);
        this.selectedClassId = created.id;
        this.message = `クラス「${created.name}」を作成しました！クラスID: ${created.classCode}`;
        this.errorMsg = '';
        this.render();
      } catch (err) {
        this.errorMsg = err instanceof Error ? err.message : '作成失敗';
        this.render();
      }
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adm-sel-cls]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        this.selectedClassId = btn.dataset.admSelCls || null;
        this.render();
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adm-tog-cls]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.admTogCls;
        if (!id) return;
        const updated = await apiClient.toggleClassActive(id);
        this.message = `クラス「${updated.name}」を${updated.isActive ? '有効化' : '無効化'}しました。`;
        this.render();
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adm-reissue]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const uid = btn.dataset.admReissue;
        if (!uid) return;
        this.reissued = await apiClient.reissueStudentPassword(uid);
        this.message = `生徒(${this.reissued.accountCode})の18文字パスワードを再発行しました。`;
        this.render();
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adm-tog-user]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const uid = btn.dataset.admTogUser;
        if (!uid) return;
        const active = await apiClient.toggleUserActive(uid);
        this.message = `アカウント状態を「${active ? '有効' : '停止中'}」に変更しました。`;
        this.render();
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adm-role]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const uid = btn.dataset.admRole;
        const cur = btn.dataset.curRole as UserRole;
        if (!uid) return;
        const order: UserRole[] = ['PLAYER', 'TEACHER', 'MODERATOR', 'ADMIN'];
        const next = order[(order.indexOf(cur) + 1) % order.length];
        try {
          await apiClient.updateUserRole(uid, next);
          this.message = `権限を ${next} に変更しました。`;
          this.render();
        } catch (err) {
          this.errorMsg = err instanceof Error ? err.message : '権限変更失敗';
          this.render();
        }
      });
    });

    this.overlay.querySelector('#adm-question-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      soundManager.playSfx('btn_click');
      const disp = this.overlay.querySelector<HTMLInputElement>('#adm-q-display')?.value || '';
      const read = this.overlay.querySelector<HTMLInputElement>('#adm-q-reading')?.value || '';
      const cat = (this.overlay.querySelector<HTMLSelectElement>('#adm-q-cat')?.value || 'RPG') as TypingQuestion['category'];
      const diff = Number(this.overlay.querySelector<HTMLSelectElement>('#adm-q-diff')?.value || 2) as 1 | 2 | 3;
      try {
        if (this.editingQuestionId) {
          await apiClient.updateQuestion(this.editingQuestionId, disp, read, cat, diff);
          this.message = '問題を更新しました！';
          this.editingQuestionId = null;
        } else {
          await apiClient.addQuestion(disp, read, cat, diff);
          this.message = '新しい問題を問題バンクに追加しました！';
        }
        this.errorMsg = '';
        this.render();
      } catch (err) {
        this.errorMsg = err instanceof Error ? err.message : '問題保存失敗';
        this.render();
      }
    });

    this.overlay.querySelector('#adm-q-cancel')?.addEventListener('click', async () => {
      this.editingQuestionId = null;
      this.render();
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adm-edit-q]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        this.editingQuestionId = btn.dataset.admEditQ || null;
        this.render();
      });
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adm-del-q]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.admDelQ;
        if (!id) return;
        try {
          await apiClient.deleteQuestion(id);
          this.message = '問題を削除しました。';
          this.errorMsg = '';
          this.render();
        } catch (err) {
          this.errorMsg = err instanceof Error ? err.message : '削除失敗';
          this.render();
        }
      });
    });

    this.overlay.querySelector('#adm-notice-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      soundManager.playSfx('btn_click');
      const title = this.overlay.querySelector<HTMLInputElement>('#adm-n-title')?.value || '';
      const body = this.overlay.querySelector<HTMLInputElement>('#adm-n-body')?.value || '';
      const cat = (this.overlay.querySelector<HTMLSelectElement>('#adm-n-cat')?.value || 'INFO') as 'INFO' | 'EVENT' | 'UPDATE' | 'MAINTENANCE';
      if (!title.trim() || !body.trim()) return;
      await apiClient.postAnnouncement(title, body, cat);
      this.message = 'お知らせを公開しました！';
      this.render();
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adm-del-ann]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.admDelAnn;
        if (!id) return;
        await apiClient.deleteAnnouncement(id);
        this.message = 'お知らせを削除しました。';
        this.render();
      });
    });

    this.overlay.querySelector('#adm-global-reload')?.addEventListener('click',async(e)=>{
      if(!window.confirm('全プレイヤーのページを再読み込みします。未保存のプレイは中断されます。実行しますか？'))return;
      const button=e.currentTarget as HTMLButtonElement;button.disabled=true;
      try{await apiClient.requestGlobalReload();window.location.reload();}
      catch(err){this.errorMsg=err instanceof Error?err.message:'再読み込み要求に失敗しました。';this.render();}
      finally{button.disabled=false;}
    });

    this.overlay.querySelector('#adm-maint-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      soundManager.playSfx('btn_click');
      const cur = apiClient.getMaintenanceState();
      const msg = this.overlay.querySelector<HTMLInputElement>('#adm-maint-msg')?.value || cur.message;
      const next = await apiClient.setMaintenance(!cur.enabled, msg);
      this.message = next.enabled ? 'メンテナンスを開始（全プレイ停止）しました。' : 'メンテナンスを解除しました。';
      this.render();
    });

    this.overlay.querySelectorAll<HTMLButtonElement>('[data-adm-set-evt]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        soundManager.playSfx('btn_click');
        const evtId = btn.dataset.admSetEvt as SeasonalEventId;
        const updated = await apiClient.setActiveSeasonalEvent(evtId);
        this.message = `開催中イベントを「${updated.title}」に切り替えました！`;
        this.render();
      });
    });
  }
}
