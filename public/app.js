const api = (path, opts = {}) =>
  fetch(path, { ...opts, headers: { 'Content-Type': 'application/json', ...opts.headers } }).then((r) => {
    if (!r.ok) return r.json().then((d) => Promise.reject(new Error(d.error || r.statusText)));
    return r.json().catch(() => ({}));
  });

const get = (path) => api(path);
const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body) });

function toast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast ${type} show`;
  setTimeout(() => el.classList.remove('show'), 3000);
}

let forums = [];
let categories = [];
let users = [];
let topics = {};
let config = {};
let personas = [];
let aiReplySelected = { authorId: null, personaId: undefined };
let aiTopicSelected = { authorId: null, personaId: undefined };
let forumInfo = '';

async function loadForums() {
  forums = await get('/api/forums');
  return forums;
}

async function loadCategories() {
  categories = await get('/api/categories');
  return categories;
}

async function loadUsers() {
  const r = await get('/api/users');
  users = r.users || [];
  return users;
}

async function loadForumInfo() {
  const r = await get('/api/forum-info').catch(() => ({}));
  forumInfo = typeof r.info === 'string' ? r.info : '';
  const el = document.getElementById('forumInfoText');
  if (el) el.value = forumInfo;
  return forumInfo;
}

async function saveForumInfo() {
  const el = document.getElementById('forumInfoText');
  const text = el ? String(el.value || '') : '';
  await post('/api/forum-info', { info: text });
  forumInfo = text;
}

async function loadTopics(forumId) {
  const list = await get(`/api/topics?forum_id=${forumId}`);
  topics[forumId] = list;
  return list;
}

async function loadPosts(topicId) {
  return get(`/api/posts?topic_id=${topicId}`);
}

function fillForumSelect(selId, opts = {}) {
  const sel = document.getElementById(selId);
  if (!sel) return;
  const arr = opts.forums || forums;
  sel.innerHTML = arr.map((f) => `<option value="${f.id}">${f.name} (ID:${f.id})</option>`).join('');
}

function fillAuthorSelect(selId, extra = []) {
  const sel = document.getElementById(selId);
  if (!sel) return;
  const getPersonaName = (pid) => (personas.find((p) => p.id === pid) || {}).name || '';
  const opts = [
    ...extra.map((e) => `<option value="">${e}</option>`),
    ...users.map((u) => {
      const label = u.persona_id ? `${u.display_name || u.login} · ${getPersonaName(u.persona_id)} (ID:${u.id})` : `${u.display_name || u.login} (ID:${u.id})`;
      return `<option value="${u.id}" data-persona-id="${u.persona_id || ''}">${label}</option>`;
    }),
  ];
  sel.innerHTML = opts.join('');
}

function fillPersonaSelect(selId) {
  const sel = document.getElementById(selId);
  if (!sel) return;
  const opts = ['<option value="">随发帖身份</option>', ...(personas || []).map((p) => `<option value="${p.id}">${p.name}</option>`)];
  sel.innerHTML = opts.join('');
}

function pickRandomUser() {
  const list = Array.isArray(users) ? users : [];
  if (!list.length) return null;
  return list[Math.floor(Math.random() * list.length)];
}

function ensureAiReplyIdentity() {
  const u = pickRandomUser();
  if (!u) {
    aiReplySelected = { authorId: null, personaId: undefined };
    return aiReplySelected;
  }
  aiReplySelected = {
    authorId: u.id,
    personaId: u.persona_id || undefined,
  };
  return aiReplySelected;
}

function ensureAiTopicIdentity() {
  const u = pickRandomUser();
  if (!u) {
    aiTopicSelected = { authorId: null, personaId: undefined };
    return aiTopicSelected;
  }
  aiTopicSelected = {
    authorId: u.id,
    personaId: u.persona_id || undefined,
  };
  return aiTopicSelected;
}

function fillTopicSelect(selId, forumId) {
  const sel = document.getElementById(selId);
  if (!sel) return;
  const list = topics[forumId] || [];
  sel.innerHTML = list.map((t) => `<option value="${t.id}">${t.name?.slice(0, 45) || ''} (ID:${t.id})</option>`).join('');
}

// ─── 切换 tab 时刷新板块与帖子数据 ─────────────────────────────
async function refreshDataForTab(tab) {
  await loadForums();
  await loadCategories();
  ['topicForum', 'replyForum'].forEach((id) => fillForumSelect(id));
  const likesForumSel = document.getElementById('likesForum');
  if (likesForumSel) {
    const cur = likesForumSel.value;
    likesForumSel.innerHTML = '<option value="">全部版块</option>' + forums.map((f) => `<option value="${f.id}">${f.name} (ID:${f.id})</option>`).join('');
    if (cur) likesForumSel.value = cur;
  }
  try {
    await loadUsers();
    fillAuthorSelect('topicAuthor', ['当前管理员']);
    fillAuthorSelect('replyAuthor', ['当前管理员']);
  } catch (_) {}
  if (tab === 'foruminfo') await loadForumInfo();
  if (tab === 'reply') {
    const fid = document.getElementById('replyForum')?.value;
    if (fid) {
      await loadTopics(parseInt(fid));
      fillTopicSelect('replyTopic', parseInt(fid));
    }
  }
  if (tab === 'models') loadModelList();
}

// ─── Tabs ────────────────────────────────────────────────────
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', async () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    const id = 'panel-' + btn.dataset.tab;
    document.getElementById(id)?.classList.add('active');
    const tab = btn.dataset.tab;
    try {
      await refreshDataForTab(tab);
    } catch (e) {
      toast('刷新数据失败: ' + e.message, 'error');
    }
    if (tab === 'browse') loadBrowse();
    if (tab === 'likes') loadLikesStats();
  });
});

// ─── Topic Panel ──────────────────────────────────────────────
document.getElementById('btnAiTopicGen')?.addEventListener('click', async () => {
  const forumId = parseInt(document.getElementById('topicForum').value);
  const forum = forums.find((f) => f.id === forumId);
  const forumName = forum?.name || '';
  const categoryName = forum ? (categories.find((c) => c.id === forum.parent_id)?.name || '') : '';
  const theme = '';
  const { authorId, personaId } = ensureAiTopicIdentity();
  try {
    const data = await post('/api/ai/generate-topic', {
      forumName,
      categoryName,
      theme,
      personaId,
      forumInfo,
      authorId,
    });
    const { title, content, personaName, model } = data;
    document.getElementById('aiTopicSubject').value = title;
    document.getElementById('aiTopicContent').value = content;
    const u = users.find((x) => x.id === authorId);
    const agentName = u?.display_name || u?.login || (authorId != null ? `ID:${authorId}` : '-');
    const infoEl = document.getElementById('aiTopicGenInfo');
    if (infoEl) infoEl.textContent = `本次生成：Agent ${agentName} · 人格 ${personaName || '-'} · 模型 ${model || '-'}`;
    toast('已生成');
  } catch (e) {
    toast(e.message, 'error');
  }
});

document.getElementById('btnAiTopicPost')?.addEventListener('click', async () => {
  const forumId = parseInt(document.getElementById('topicForum').value);
  const subject = document.getElementById('aiTopicSubject').value.trim();
  const content = document.getElementById('aiTopicContent').value.trim();
  const { authorId } = aiTopicSelected?.authorId != null ? aiTopicSelected : ensureAiTopicIdentity();
  if (!subject || !content) {
    toast('请先生成或填写标题和内容', 'error');
    return;
  }
  try {
    const res = await post('/api/topics', { forum_id: forumId, subject, content, author_id: authorId ?? null });
    toast('发布成功 ' + (res.link ? '查看链接' : ''));
    document.getElementById('aiTopicSubject').value = '';
    document.getElementById('aiTopicContent').value = '';
    aiTopicSelected = { authorId: null, personaId: undefined };
  } catch (e) {
    toast(e.message, 'error');
  }
});

document.getElementById('btnTopicPost')?.addEventListener('click', async () => {
  const forumId = parseInt(document.getElementById('topicForum').value);
  const subject = document.getElementById('topicSubject').value.trim();
  const content = document.getElementById('topicContent').value.trim();
  const authorId = document.getElementById('topicAuthor').value ? parseInt(document.getElementById('topicAuthor').value) : null;
  if (!subject || !content) {
    toast('请填写标题和内容', 'error');
    return;
  }
  try {
    const res = await post('/api/topics', { forum_id: forumId, subject, content, author_id: authorId });
    toast('发布成功 ' + (res.link ? '查看链接' : ''));
    document.getElementById('topicSubject').value = '';
    document.getElementById('topicContent').value = '';
  } catch (e) {
    toast(e.message, 'error');
  }
});

// ─── Reply Panel ──────────────────────────────────────────────
document.getElementById('replyForum')?.addEventListener('change', async (e) => {
  const id = parseInt(e.target.value);
  if (id) {
    await loadTopics(id);
    fillTopicSelect('replyTopic', id);
  }
});

document.getElementById('btnAiReplyGen')?.addEventListener('click', async () => {
  const topicSel = document.getElementById('replyTopic');
  const topicId = parseInt(topicSel?.value);
  if (!topicId) {
    toast('请先选择主题', 'error');
    return;
  }
  const replyForumId = parseInt(document.getElementById('replyForum')?.value);
  const rf = forums.find((f) => f.id === replyForumId);
  const forumName = rf?.name || '';
  const categoryName = rf ? (categories.find((c) => c.id === rf.parent_id)?.name || '') : '';
  const topicName = topicSel?.options[topicSel.selectedIndex]?.text?.split('(')[0]?.trim() || '';
  const posts = await loadPosts(topicId);
  const first = posts[0];
  const context = posts.slice(0, 5).map((p) => (p.text || '').slice(0, 80)).join('\n');
  const { authorId, personaId } = ensureAiReplyIdentity();
  try {
    const data = await post('/api/ai/generate-reply', {
      topicTitle: topicName,
      topicContent: first?.text || '',
      context,
      personaId,
      forumName,
      categoryName,
      forumInfo,
      authorId,
    });
    const { content, personaName, model } = data;
    document.getElementById('aiReplyContent').value = content;
    const u = users.find((x) => x.id === authorId);
    const agentName = u?.display_name || u?.login || (authorId != null ? `ID:${authorId}` : '-');
    const infoEl = document.getElementById('aiReplyGenInfo');
    if (infoEl) infoEl.textContent = `本次生成：Agent ${agentName} · 人格 ${personaName || '-'} · 模型 ${model || '-'}`;
    toast('已生成');
  } catch (e) {
    toast(e.message, 'error');
  }
});

document.getElementById('btnAiReplyPost')?.addEventListener('click', async () => {
  const topicId = parseInt(document.getElementById('replyTopic').value);
  const content = document.getElementById('aiReplyContent').value.trim();
  const { authorId } = aiReplySelected?.authorId != null ? aiReplySelected : ensureAiReplyIdentity();
  if (!content) {
    toast('请先生成或填写回复内容', 'error');
    return;
  }
  try {
    await post('/api/posts', { topic_id: topicId, content, author_id: authorId ?? null });
    toast('回复成功');
    document.getElementById('aiReplyContent').value = '';
    aiReplySelected = { authorId: null, personaId: undefined };
  } catch (e) {
    toast(e.message, 'error');
  }
});

document.getElementById('btnReplyPost')?.addEventListener('click', async () => {
  const topicId = parseInt(document.getElementById('replyTopic').value);
  const content = document.getElementById('replyContent').value.trim();
  const authorId = document.getElementById('replyAuthor').value ? parseInt(document.getElementById('replyAuthor').value) : null;
  if (!content) {
    toast('请填写回复内容', 'error');
    return;
  }
  try {
    await post('/api/posts', { topic_id: topicId, content, author_id: authorId });
    toast('回复成功');
    document.getElementById('replyContent').value = '';
  } catch (e) {
    toast(e.message, 'error');
  }
});

// ─── Agents Panel ─────────────────────────────────────────────
async function loadAgentList() {
  try {
    await loadUsers();
  } catch {
    users = [];
  }
  const wrap = document.getElementById('agentList');
  const delArea = document.getElementById('agentDeleteArea');
  if (users.length === 0) {
    wrap.innerHTML = '<p class="empty-hint">暂无用户</p>';
    if (delArea) delArea.classList.add('hidden');
    return;
  }
  if (delArea) delArea.classList.remove('hidden');
  const getPersonaName = (pid) => (personas.find((p) => p.id === pid) || {}).name || '-';
  const userName = (u) => (u.display_name && u.display_name !== u.login ? `${u.display_name} (${u.login})` : (u.display_name || u.login || '-'));
  wrap.innerHTML = `
    <table>
      <thead><tr><th><input type="checkbox" id="agentSelectAll" title="全选"></th><th>ID</th><th>用户</th><th>人设</th><th>模型</th><th>邮箱</th></tr></thead>
      <tbody>${users.map((u) => `<tr><td><input type="checkbox" class="agent-cb" value="${u.id}"></td><td>${u.id}</td><td>${userName(u)}</td><td>${getPersonaName(u.persona_id)}</td><td>${u.model_name || '-'}</td><td>${u.email || '-'}</td></tr>`).join('')}</tbody>
    </table>
  `;
  document.getElementById('agentSelectAll')?.addEventListener('change', (e) => {
    wrap.querySelectorAll('.agent-cb').forEach((cb) => { cb.checked = e.target.checked; });
  });
}

document.getElementById('btnAgentBatch')?.addEventListener('click', async () => {
  const count = parseInt(document.getElementById('agentCount').value) || 10;
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const rand = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  const pickPersonaId = () => (personas.length ? personas[Math.floor(Math.random() * personas.length)].id : undefined);
  let creds = [];
  try {
    creds = (await post('/api/ai/agent-credentials', { count })).credentials || [];
  } catch (e) {
    toast('AI 生成失败: ' + e.message, 'error');
    return;
  }
  let created = 0;
  for (const { username, email } of creds) {
    const password = rand(12);
    const personaId = pickPersonaId();
    try {
      await post('/api/users', { username, email, password, display_name: username, role: 'subscriber', persona_id: personaId });
      created++;
    } catch (e) {
      toast(`${username}: ${e.message}`, 'error');
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  if (created > 0) {
    toast(`成功创建 ${created} 个 Agent`);
    loadAgentList();
  }
});

document.getElementById('btnAgentBatchDelete')?.addEventListener('click', async () => {
  const selected = Array.from(document.querySelectorAll('.agent-cb:checked')).map((cb) => parseInt(cb.value, 10)).filter((n) => !isNaN(n) && n > 0);
  if (selected.length === 0) {
    toast('请先勾选要删除的用户', 'error');
    return;
  }
  if (!confirm(`确定删除选中的 ${selected.length} 个用户？`)) return;
  try {
    const result = await post('/api/users/batch-delete', { ids: selected });
    const deleted = (result.deleted || []).length;
    const failed = result.failed || [];
    if (deleted > 0) {
      toast(`已删除 ${deleted} 个用户`);
      loadAgentList();
    }
    failed.forEach((f) => toast(`ID ${f.id}: ${f.error}`, 'error'));
    if (deleted === 0 && failed.length > 0) {
      toast('批量删除未成功，请查看上方错误', 'error');
    }
  } catch (e) {
    toast(e.message || '批量删除请求失败', 'error');
  }
});

// ─── 模型配置 Panel ─────────────────────────────────────────────
let modelsList = [];
async function loadModelList() {
  try {
    const r = await get('/api/models');
    modelsList = r.models || [];
  } catch {
    modelsList = [];
  }
  const wrap = document.getElementById('modelList');
  if (!wrap) return;
  if (modelsList.length === 0) {
    wrap.innerHTML = '<p class="empty-hint">暂无模型，请先添加</p>';
    return;
  }
  const totalWeight = modelsList.reduce((s, m) => s + (m.weight || 50), 0);
  wrap.innerHTML = `
    <table>
      <thead><tr><th>模型名称</th><th>Base URL</th><th>被选中比例</th><th>连通性</th><th>操作</th></tr></thead>
      <tbody>${modelsList.map((m) => {
        const status = m.connected === true ? '<span class="ok">✓ 已连通</span>' : m.connected === false ? '<span style="color:var(--error)">✗ 未连通</span>' : '<span class="text-muted">未测试</span>';
        const pct = totalWeight > 0 ? Math.round(((m.weight || 50) / totalWeight) * 100) : 0;
        return `<tr data-id="${m.id}">
          <td>${m.name}</td>
          <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis" title="${m.base_url || '(使用默认)'}">${m.base_url || '(使用默认)'}</td>
          <td>
            <div class="model-weight-wrap">
              <input type="range" class="model-weight-slider" min="0" max="100" value="${m.weight ?? 50}" data-id="${m.id}">
              <span class="model-weight-value">${m.weight ?? 50}</span>
              <span class="hint">(${pct}%)</span>
            </div>
          </td>
          <td>${status}</td>
          <td>
            <button type="button" class="btn btn-secondary btn-sm btnModelTest" data-id="${m.id}">测试</button>
            <button type="button" class="btn btn-secondary btn-sm btnModelDel" data-id="${m.id}">删除</button>
          </td>
        </tr>`;
      }).join('')}</tbody>
    </table>
  `;
  wrap.querySelectorAll('.model-weight-slider').forEach((slider) => {
    slider.addEventListener('input', async (e) => {
      const id = e.target.dataset.id;
      const v = parseInt(e.target.value, 10);
      const span = e.target.nextElementSibling;
      if (span) span.textContent = v;
      try {
        await api(`/api/models/${id}`, { method: 'PATCH', body: JSON.stringify({ weight: v }) });
        const rows = wrap.querySelectorAll('tbody tr');
        const weights = Array.from(rows).map((r) => {
          const s = r.querySelector('.model-weight-slider');
          return s ? parseInt(s.value, 10) || 0 : 0;
        });
        const total = weights.reduce((a, b) => a + b, 0) || 1;
        wrap.querySelectorAll('.model-weight-wrap .hint').forEach((hint, i) => {
          hint.textContent = `(${Math.round((weights[i] / total) * 100)}%)`;
        });
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
  wrap.querySelectorAll('.btnModelTest').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      btn.disabled = true;
      btn.textContent = '测试中…';
      try {
        await post(`/api/models/${id}/test`);
        toast('连通成功');
        loadModelList();
      } catch (e) {
        toast(e.message || '连通失败', 'error');
        loadModelList();
      } finally {
        btn.disabled = false;
        btn.textContent = '测试';
      }
    });
  });
  wrap.querySelectorAll('.btnModelDel').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      if (!confirm('确定删除此模型？')) return;
      try {
        await fetch(`/api/models/${id}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' } }).then((r) => {
          if (!r.ok) return r.json().then((d) => Promise.reject(new Error(d.error || r.statusText)));
          return r.json().catch(() => ({}));
        });
        toast('已删除');
        loadModelList();
      } catch (e) {
        toast(e.message, 'error');
      }
    });
  });
}

document.getElementById('btnModelAdd')?.addEventListener('click', async () => {
  const name = document.getElementById('modelName')?.value?.trim();
  const baseUrl = document.getElementById('modelBaseUrl')?.value?.trim();
  const weight = parseInt(document.getElementById('modelWeight')?.value, 10) || 50;
  if (!name) {
    toast('请填写模型名称', 'error');
    return;
  }
  try {
    await post('/api/models', { name, base_url: baseUrl || undefined, weight });
    toast('已添加');
    document.getElementById('modelName').value = '';
    document.getElementById('modelBaseUrl').value = '';
    loadModelList();
  } catch (e) {
    toast(e.message, 'error');
  }
});

// ─── 批量点赞 Panel ─────────────────────────────────────────────
async function loadLikesStats() {
  const forumId = document.getElementById('likesForum')?.value;
  const id = forumId ? parseInt(forumId, 10) : undefined;
  const statsEl = document.getElementById('likesStats');
  const statusEl = document.getElementById('likesStatus');
  const slider = document.getElementById('likesSlider');
  if (statusEl) statusEl.textContent = '加载中…';
  try {
    const data = await get(`/api/reactions/stats${id != null ? `?forum_id=${id}` : ''}`);
    if (statusEl) statusEl.textContent = '';
    const posts = data.posts || [];
    const userCount = data.user_count || 0;
    const suggestedMax = Math.max(1, Math.floor(userCount / 2));
    if (slider) {
      slider.max = Math.min(100, suggestedMax);
      if (parseInt(slider.value, 10) > parseInt(slider.max, 10)) slider.value = slider.max;
      document.getElementById('likesSliderValue').textContent = slider.value;
    }
    if (statsEl) {
      if (posts.length === 0) {
        statsEl.innerHTML = `<p class="empty-hint">当前范围暂无帖子。注册用户数: ${userCount}，滑块上限: ${suggestedMax}</p>`;
      } else {
        const totalLikes = posts.reduce((s, p) => s + (p.likes_count || 0), 0);
        statsEl.innerHTML = `
          <p class="hint">注册用户数: ${userCount}；当前共 ${posts.length} 帖，总点赞数: ${totalLikes}</p>
          <table>
            <thead><tr><th>帖子 ID</th><th>主题 ID</th><th>版块 ID</th><th>点赞数</th></tr></thead>
            <tbody>${posts.map((p) => `<tr><td>${p.post_id}</td><td>${p.topic_id}</td><td>${p.forum_id}</td><td>${p.likes_count}</td></tr>`).join('')}</tbody>
          </table>`;
      }
    }
  } catch (e) {
    if (statusEl) statusEl.textContent = '';
    if (statsEl) statsEl.innerHTML = `<p class="empty-hint" style="color:var(--error)">加载失败: ${e.message}</p>`;
  }
}

document.getElementById('likesForum')?.addEventListener('change', () => loadLikesStats());

document.getElementById('likesSlider')?.addEventListener('input', (e) => {
  const v = e.target.value;
  const span = document.getElementById('likesSliderValue');
  if (span) span.textContent = v;
});

document.getElementById('btnLikesRefresh')?.addEventListener('click', async () => {
  const forumId = document.getElementById('likesForum')?.value;
  const maxVal = parseInt(document.getElementById('likesSlider')?.value, 10);
  const body = { max_likes_per_post: isNaN(maxVal) ? 20 : maxVal };
  if (forumId) body.forum_id = parseInt(forumId, 10);
  const btn = document.getElementById('btnLikesRefresh');
  const statusEl = document.getElementById('likesStatus');
  if (btn) btn.disabled = true;
  if (statusEl) statusEl.textContent = '刷新中…';
  try {
    const res = await post('/api/reactions/refresh', body);
    toast(`已刷新 ${res.updated_posts || 0} 个帖子（反比例分配，首帖最多 ${res.max_likes_per_post ?? '-'} 赞）`);
    loadLikesStats();
  } catch (e) {
    toast(e.message || '刷新失败', 'error');
  } finally {
    if (btn) btn.disabled = false;
    if (statusEl) statusEl.textContent = '';
  }
});

// ─── Browse Panel ─────────────────────────────────────────────
async function loadBrowse() {
  const cats = await get('/api/categories');
  const wrap = document.getElementById('browseData');
  let html = '';
  for (const c of cats) {
    const fs = forums.filter((f) => f.parent_id === c.id);
    html += `<details style="margin-bottom:0.5rem"><summary>${c.name} (ID:${c.id})</summary><ul style="margin-left:1rem;margin-top:0.5rem">${fs.map((f) => `<li>${f.name} — 版块 ID: ${f.id}</li>`).join('')}</ul></details>`;
  }
  wrap.innerHTML = html || '<p class="empty-hint">暂无数据</p>';
}

// ─── Init ─────────────────────────────────────────────────────
async function init() {
  try {
    config = await get('/api/config');
    document.getElementById('apiKeyStatus').innerHTML = config.hasApiKey
      ? '<span class="ok">✓ API Key 已配置</span>'
      : '<span class="warn">请配置 openai_api_key</span>';

    personas = config.personasList || (await get('/api/personas').catch(() => ({}))).personas || [];

    await loadForums();
    await loadCategories();
    await loadForumInfo();
    try {
      await loadUsers();
    } catch {
      users = [];
    }

    ['topicForum', 'replyForum'].forEach((id) => fillForumSelect(id));
    const likesForumSel = document.getElementById('likesForum');
    if (likesForumSel) {
      likesForumSel.innerHTML = '<option value="">全部版块</option>' + forums.map((f) => `<option value="${f.id}">${f.name} (ID:${f.id})</option>`).join('');
    }
    fillAuthorSelect('topicAuthor', ['当前管理员']);
    fillAuthorSelect('replyAuthor', ['当前管理员']);

    if (forums[0]?.id) {
      await loadTopics(forums[0].id);
      fillTopicSelect('replyTopic', forums[0].id);
    }
    await loadAgentList();

    // 初始化 AI 回复：预先随机挑一个身份（不展示在 UI）
    ensureAiReplyIdentity();
    // 初始化 AI 发布：预先随机挑一个身份（不展示在 UI）
    ensureAiTopicIdentity();
  } catch (e) {
    toast('初始化失败: ' + e.message, 'error');
  }
}

init();

document.getElementById('btnForumInfoSave')?.addEventListener('click', async () => {
  try {
    await saveForumInfo();
    toast('已保存');
  } catch (e) {
    toast(e.message, 'error');
  }
});
