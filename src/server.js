import express from 'express';
import fs from 'fs';
import http from 'http';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { loadConfig, getUsers } from './config.js';
import { ForumClient } from './forum-client.js';
import { generateReply, generateReplyTimed, generateTopic, generateAgentCredentials, PERSONAS, getPersonaById, DEFAULT_PERSONAS, QUESTIONER_PERSONAS, generateContent } from './ai-generator.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const isDev = process.env.NODE_ENV === 'development';
const dataDir = join(__dirname, '..', 'data');
const agentPersonasPath = join(dataDir, 'agent-personas.json');
const agentModelsPath = join(dataDir, 'agent-models.json');
const modelsPath = join(dataDir, 'models.json');
const forumInfoPath = join(dataDir, 'forum-info.json');

function readAgentPersonas() {
  try {
    const raw = fs.readFileSync(agentPersonasPath, 'utf-8');
    const data = JSON.parse(raw);
    return typeof data === 'object' && data !== null ? data : {};
  } catch {
    return {};
  }
}

function writeAgentPersonas(map) {
  try {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(agentPersonasPath, JSON.stringify(map, null, 2), 'utf-8');
  } catch (e) {
    throw new Error('写入 Agent 人设绑定失败: ' + e.message);
  }
}

function readForumInfo() {
  try {
    const raw = fs.readFileSync(forumInfoPath, 'utf-8');
    const data = JSON.parse(raw);
    const info = typeof data?.info === 'string' ? data.info : '';
    return info;
  } catch {
    return '';
  }
}

function writeForumInfo(info) {
  try {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(forumInfoPath, JSON.stringify({ info: String(info || '') }, null, 2), 'utf-8');
  } catch (e) {
    throw new Error('写入论坛基础信息失败: ' + e.message);
  }
}

function readModels() {
  try {
    const raw = fs.readFileSync(modelsPath, 'utf-8');
    const data = JSON.parse(raw);
    const list = Array.isArray(data?.models) ? data.models : [];
    return list;
  } catch {
    return [];
  }
}

function writeModels(models) {
  try {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(modelsPath, JSON.stringify({ models }, null, 2), 'utf-8');
  } catch (e) {
    throw new Error('写入模型配置失败: ' + e.message);
  }
}

function readAgentModels() {
  try {
    const raw = fs.readFileSync(agentModelsPath, 'utf-8');
    const data = JSON.parse(raw);
    return typeof data === 'object' && data !== null ? data : {};
  } catch {
    return {};
  }
}

function writeAgentModels(map) {
  try {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(agentModelsPath, JSON.stringify(map, null, 2), 'utf-8');
  } catch (e) {
    throw new Error('写入 Agent 模型绑定失败: ' + e.message);
  }
}

function pickModelByWeight(models) {
  const connected = models.filter((m) => m.connected !== false && (m.weight || 0) > 0);
  if (connected.length === 0) return null;
  const total = connected.reduce((s, m) => s + (m.weight || 50), 0);
  let r = Math.random() * total;
  for (const m of connected) {
    r -= m.weight || 50;
    if (r <= 0) return m;
  }
  return connected[connected.length - 1];
}

function aiOptsFromModel(modelConfig, config = cfg) {
  const c = config || cfg;
  const apiKey = c?.openai_api_key || c?.api_key;
  const baseUrl = modelConfig?.base_url || c?.openai_base_url || 'https://api.deepseek.com';
  const model = modelConfig?.name || c?.ai_model || 'deepseek-chat';
  return { apiKey, baseUrl, model };
}

function getModelOptsForAuthor(authorId) {
  const modelMap = readAgentModels();
  const modelName = authorId != null ? modelMap[String(authorId)] : null;
  const models = readModels();
  const m = modelName ? models.find((x) => x.name === modelName) : null;
  if (m) return aiOptsFromModel(m);
  return aiOptsFromModel({ name: cfg?.ai_model, base_url: cfg?.openai_base_url });
}

function getModelOptsForCredentials() {
  const models = readModels();
  const picked = pickModelByWeight(models);
  if (picked) return aiOptsFromModel(picked);
  return aiOptsFromModel({ name: cfg?.ai_model, base_url: cfg?.openai_base_url });
}

const app = express();
app.use(express.json());
const distPath = join(__dirname, '../dist');

let cfg;
let client;

function init() {
  cfg = loadConfig();
  const users = getUsers(cfg);
  if (!users.length) throw new Error('config.json 需配置管理员账号');
  client = new ForumClient(cfg.base_url, users[0].username, users[0].app_password);
}


// ─── API 路由 ─────────────────────────────────────────────────

app.get('/api/config', (req, res) => {
  try {
    if (!cfg) init();
    res.json({
      hasApiKey: !!(cfg.openai_api_key || cfg.api_key),
      personas: DEFAULT_PERSONAS,
      questionerPersonas: QUESTIONER_PERSONAS,
      personasList: PERSONAS,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/models', (req, res) => {
  try {
    res.json({ models: readModels() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/models', (req, res) => {
  try {
    const models = readModels();
    const { name, base_url, weight } = req.body;
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: '请填写模型名称' });
    }
    const id = 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    models.push({
      id,
      name: name.trim(),
      base_url: typeof base_url === 'string' ? base_url.trim() || undefined : undefined,
      weight: Math.max(0, Math.min(100, parseInt(weight, 10) || 50)),
      connected: undefined,
    });
    writeModels(models);
    res.json({ ok: true, models });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.patch('/api/models/:id', (req, res) => {
  try {
    const models = readModels();
    const idx = models.findIndex((m) => m.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: '模型不存在' });
    const { name, base_url, weight } = req.body;
    if (name != null && typeof name === 'string') models[idx].name = name.trim();
    if (base_url !== undefined) models[idx].base_url = typeof base_url === 'string' ? base_url.trim() || undefined : base_url;
    if (weight != null) models[idx].weight = Math.max(0, Math.min(100, parseInt(weight, 10) || 50));
    writeModels(models);
    res.json({ ok: true, models });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/models/:id', (req, res) => {
  try {
    const models = readModels().filter((m) => m.id !== req.params.id);
    writeModels(models);
    res.json({ ok: true, models });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/models/:id/test', async (req, res) => {
  try {
    if (!cfg) init();
    const models = readModels();
    const m = models.find((x) => x.id === req.params.id);
    if (!m) return res.status(404).json({ error: '模型不存在' });
    const opts = aiOptsFromModel(m);
    if (!opts.apiKey) return res.status(400).json({ error: '请先配置 openai_api_key' });
    await generateContent('hi', { ...opts, maxTokens: 5 });
    const idx = models.findIndex((x) => x.id === m.id);
    if (idx >= 0) {
      models[idx].connected = true;
      writeModels(models);
    }
    res.json({ ok: true, connected: true });
  } catch (e) {
    const models = readModels();
    const idx = models.findIndex((x) => x.id === req.params.id);
    if (idx >= 0) {
      models[idx].connected = false;
      writeModels(models);
    }
    const msg = e.response?.data?.error?.message || e.response?.data?.message || e.message;
    res.status(500).json({ error: msg || '连通性测试失败', connected: false });
  }
});

app.get('/api/personas', (req, res) => {
  res.json({ personas: PERSONAS });
});

app.get('/api/forum-info', (req, res) => {
  try {
    res.json({ info: readForumInfo() });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/forum-info', (req, res) => {
  try {
    const info = typeof req.body?.info === 'string' ? req.body.info : '';
    writeForumInfo(info);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/categories', async (req, res) => {
  try {
    if (!client) init();
    const data = await client.getCategories();
    res.json(data);
  } catch (e) {
    const status = e.response?.status || 500;
    const msg = status === 401
      ? '认证失败：请检查 config.json 中的 username 和 app_password，确保已在 WordPress 后台生成应用程序密码'
      : (e.response?.data?.message || e.message);
    res.status(status).json({ error: msg });
  }
});

app.get('/api/forums', async (req, res) => {
  try {
    if (!client) init();
    const categoryId = req.query.category_id;
    const data = await client.getForums(categoryId ? parseInt(categoryId) : undefined);
    res.json(data);
  } catch (e) {
    const status = e.response?.status || 500;
    const msg = status === 401
      ? '认证失败：请检查 config.json 中的 username 和 app_password'
      : (e.response?.data?.message || e.message);
    res.status(status).json({ error: msg });
  }
});

app.get('/api/topics', async (req, res) => {
  try {
    if (!client) init();
    const forumId = parseInt(req.query.forum_id);
    const data = await client.getTopics(forumId, 1, 50);
    res.json(data);
  } catch (e) {
    const status = e.response?.status || 500;
    const msg = status === 401 ? '认证失败：请检查 config.json' : (e.response?.data?.message || e.message);
    res.status(status).json({ error: msg });
  }
});

app.get('/api/posts', async (req, res) => {
  try {
    if (!client) init();
    const topicId = parseInt(req.query.topic_id);
    const data = await client.getPosts(topicId, 1, 100);
    res.json(data);
  } catch (e) {
    const status = e.response?.status || 500;
    const msg = status === 401 ? '认证失败：请检查 config.json' : (e.response?.data?.message || e.message);
    res.status(status).json({ error: msg });
  }
});

app.get('/api/users', async (req, res) => {
  try {
    if (!client) init();
    const data = await client.listUsers(1, 100);
    const raw = data.users || data || [];
    const adminLogin = (getUsers(cfg)[0] || {}).username || (cfg.username || '').toLowerCase();
    const users = Array.isArray(raw)
      ? raw.filter((u) => String(u.login || u.username || '').toLowerCase() !== adminLogin)
      : raw;
    const map = readAgentPersonas();
    const modelMap = readAgentModels();
    const enriched = Array.isArray(users)
      ? users.map((u) => ({ ...u, persona_id: map[String(u.id)] || null, model_name: modelMap[String(u.id)] || null }))
      : users;
    res.json(Array.isArray(users) ? { users: enriched } : data);
  } catch (e) {
    const status = e.response?.status || 500;
    const msg = status === 401
      ? '认证失败：请检查 config.json 中的 username 和 app_password。用户列表需登录才能获取。'
      : (e.response?.data?.message || e.message);
    res.status(status).json({ error: msg });
  }
});

const authErrMsg = '认证失败：请检查 config.json 中的 username 和 app_password，确保已在 WordPress 用户设置中生成「应用程序密码」并填入。';

app.post('/api/topics', async (req, res) => {
  try {
    if (!client) init();
    const { forum_id, subject, content, author_id } = req.body;
    const data = await client.createTopic(forum_id, subject, content, author_id ?? null);
    res.json(data);
  } catch (e) {
    const status = e.response?.status || 500;
    const msg = status === 401 ? authErrMsg : (e.response?.data?.message || e.message);
    res.status(status).json({ error: msg });
  }
});

app.post('/api/posts', async (req, res) => {
  try {
    if (!client) init();
    const { topic_id, content, author_id } = req.body;
    const data = await client.createPost(topic_id, content, author_id ?? null);
    res.json(data);
  } catch (e) {
    const status = e.response?.status || 500;
    const msg = status === 401 ? authErrMsg : (e.response?.data?.message || e.message);
    res.status(status).json({ error: msg });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    if (!client) init();
    const { username, email, password, display_name, role, persona_id, model_name } = req.body;
    const data = await client.createUser(username, email, password, {
      displayName: display_name,
      role: role || 'subscriber',
    });
    const userId = data.user_id ?? data.id ?? data.user?.id;
    if (userId != null) {
      if (persona_id) {
        const map = readAgentPersonas();
        map[String(userId)] = persona_id;
        writeAgentPersonas(map);
      }
      let assignedModel = model_name;
      if (!assignedModel) {
        const models = readModels();
        const picked = pickModelByWeight(models);
        if (picked) assignedModel = picked.name;
      }
      if (assignedModel) {
        const modelMap = readAgentModels();
        modelMap[String(userId)] = assignedModel;
        writeAgentModels(modelMap);
      }
    }
    res.json(data);
  } catch (e) {
    res.status(e.response?.status || 500).json({ error: e.message });
  }
});

app.delete('/api/users/:id', async (req, res) => {
  try {
    if (!client) init();
    const userId = req.params.id;
    const data = await client.deleteUser(parseInt(userId));
    const map = readAgentPersonas();
    const modelMap = readAgentModels();
    if (map[userId] !== undefined) {
      delete map[userId];
      writeAgentPersonas(map);
    }
    if (modelMap[userId] !== undefined) {
      delete modelMap[userId];
      writeAgentModels(modelMap);
    }
    res.json(data);
  } catch (e) {
    res.status(e.response?.status || 500).json({ error: e.message });
  }
});

app.post('/api/users/batch-delete', async (req, res) => {
  try {
    if (!client) init();
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((id) => parseInt(id, 10)).filter((n) => n > 0) : [];
    if (ids.length === 0) {
      return res.status(400).json({ error: '请提供要删除的用户 ID 数组 ids' });
    }
    const data = await client.deleteUsersBatch(ids);
    const map = readAgentPersonas();
    const modelMap = readAgentModels();
    let changed = false;
    for (const id of data.deleted || []) {
      if (map[String(id)] !== undefined) {
        delete map[String(id)];
        changed = true;
      }
      if (modelMap[String(id)] !== undefined) {
        delete modelMap[String(id)];
        changed = true;
      }
    }
    if (changed) {
      writeAgentPersonas(map);
      writeAgentModels(modelMap);
    }
    res.json(data);
  } catch (e) {
    const status = e.response?.status || 500;
    let msg = e.response?.data?.message || e.message;
    if (status === 500 && e.response?.data && typeof e.response.data === 'string' && e.response.data.includes('致命错误')) {
      msg = 'WordPress 端发生致命错误，请到 WordPress 服务器开启 WP_DEBUG 并查看 PHP 错误日志';
    }
    res.status(status).json({ error: msg });
  }
});

app.get('/api/identities', (req, res) => {
  res.json({ identities: [] });
});

app.get('/api/reactions/stats', async (req, res) => {
  try {
    if (!client) init();
    const forumId = req.query.forum_id ? parseInt(req.query.forum_id) : undefined;
    const data = await client.getReactionsStats(forumId);
    res.json(data);
  } catch (e) {
    const status = e.response?.status || 500;
    const msg = e.response?.data?.message || e.message;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/reactions/refresh', async (req, res) => {
  try {
    if (!client) init();
    const forumId = req.body?.forum_id != null ? parseInt(req.body.forum_id) : undefined;
    const maxLikes = req.body?.max_likes_per_post != null ? parseInt(req.body.max_likes_per_post, 10) : undefined;
    const data = await client.refreshReactions(forumId, maxLikes);
    res.json(data);
  } catch (e) {
    const status = e.response?.status || 500;
    const msg = e.response?.data?.message || e.message;
    res.status(status).json({ error: msg });
  }
});

app.post('/api/ai/generate-topic', async (req, res) => {
  try {
    if (!cfg) init();
    const { forumName, categoryName, theme, persona, personaId, forumInfo, authorId } = req.body;
    const opts = getModelOptsForAuthor(authorId);
    const pObj = personaId ? getPersonaById(personaId) : null;
    const [title, content] = await generateTopic(forumName, categoryName || '', theme || '', {
      persona: persona || undefined,
      personaId: personaId || undefined,
      forumInfo: typeof forumInfo === 'string' ? forumInfo : undefined,
      ...opts,
    });
    res.json({
      title,
      content,
      personaId: personaId || null,
      personaName: pObj ? pObj.name : null,
      model: opts.model || null,
    });
  } catch (e) {
    const msg = e.response?.data?.error?.message || e.response?.data?.message || e.message;
    res.status(500).json({ error: `AI 生成失败: ${msg}` });
  }
});

app.post('/api/ai/agent-credentials', async (req, res) => {
  try {
    if (!cfg) init();
    const count = Math.min(Math.max(parseInt(req.body?.count) || 10, 1), 50);
    const personaId = req.body?.personaId || undefined;
    const forumInfo = readForumInfo();
    const opts = getModelOptsForCredentials();
    const creds = await generateAgentCredentials(count, { ...opts, personaId, forumInfo });
    res.json({ credentials: creds });
  } catch (e) {
    const msg = e.response?.data?.error?.message || e.response?.data?.message || e.message;
    res.status(500).json({ error: msg || e.message });
  }
});

app.post('/api/ai/generate-reply', async (req, res) => {
  try {
    if (!cfg) init();
    const { topicTitle, topicContent, context, persona, personaId, forumName, categoryName, forumInfo, authorId } = req.body;
    const opts = getModelOptsForAuthor(authorId);
    const pObj = personaId ? getPersonaById(personaId) : null;
    const content = await generateReply(
      topicTitle,
      topicContent,
      context || '',
      {
        persona: persona || undefined,
        personaId: personaId || undefined,
        forumName: typeof forumName === 'string' ? forumName : undefined,
        categoryName: typeof categoryName === 'string' ? categoryName : undefined,
        forumInfo: typeof forumInfo === 'string' ? forumInfo : undefined,
        ...opts,
      }
    );
    res.json({
      content,
      personaId: personaId || null,
      personaName: pObj ? pObj.name : null,
      model: opts.model || null,
    });
  } catch (e) {
    const msg = e.response?.data?.error?.message || e.response?.data?.message || e.message;
    res.status(500).json({ error: `AI 生成失败: ${msg}` });
  }
});

app.post('/api/ai/generate-reply-timed', async (req, res) => {
  try {
    if (!cfg) init();
    const { topicTitle, fullThread, agents } = req.body;
    if (!Array.isArray(fullThread) || !Array.isArray(agents) || agents.length === 0) {
      return res.status(400).json({ error: '需要 fullThread 数组和至少一个 agents' });
    }
    const agentsWithPersona = agents.map((a) => ({
      id: a.id,
      name: a.name || a.display_name || a.login || String(a.id),
      personaId: a.persona_id || a.personaId || undefined,
    }));
    const opts = getModelOptsForCredentials();
    const { content, author_id } = await generateReplyTimed(
      topicTitle || '',
      fullThread,
      agentsWithPersona,
      opts
    );
    const chosen = agentsWithPersona.find((a) => a.id === author_id);
    res.json({
      content,
      author_id,
      authorName: chosen ? chosen.name : null,
      model: opts.model || null,
    });
  } catch (e) {
    const msg = e.response?.data?.error?.message || e.response?.data?.message || e.message;
    res.status(500).json({ error: `AI 生成失败: ${msg}` });
  }
});

// ─── 定时任务 Scheduler ─────────────────────────────────────────────────

const DEFAULT_MIN_MINUTES = 5;
const DEFAULT_MAX_MINUTES = 120;

function readSchedulerConfig() {
  try {
    const p = join(dataDir, 'scheduler.json');
    const raw = fs.readFileSync(p, 'utf-8');
    const d = JSON.parse(raw);
    return {
      startTime: typeof d.startTime === 'string' ? d.startTime : '09:00',
      endTime: typeof d.endTime === 'string' ? d.endTime : '22:00',
      minIntervalMinutes: Math.max(1, Math.min(1440, parseInt(d.minIntervalMinutes, 10) || DEFAULT_MIN_MINUTES)),
      maxIntervalMinutes: Math.max(1, Math.min(1440, parseInt(d.maxIntervalMinutes, 10) || DEFAULT_MAX_MINUTES)),
      topicRatio: Math.max(0, Math.min(100, parseInt(d.topicRatio, 10) || 50)),
    };
  } catch {
    return {
      startTime: '09:00',
      endTime: '22:00',
      minIntervalMinutes: DEFAULT_MIN_MINUTES,
      maxIntervalMinutes: DEFAULT_MAX_MINUTES,
      topicRatio: 50,
    };
  }
}

function writeSchedulerConfig(obj) {
  try {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    const p = join(dataDir, 'scheduler.json');
    const current = readSchedulerConfig();
    const next = {
      startTime: typeof obj.startTime === 'string' ? obj.startTime : current.startTime,
      endTime: typeof obj.endTime === 'string' ? obj.endTime : current.endTime,
      minIntervalMinutes: typeof obj.minIntervalMinutes === 'number' ? obj.minIntervalMinutes : current.minIntervalMinutes,
      maxIntervalMinutes: typeof obj.maxIntervalMinutes === 'number' ? obj.maxIntervalMinutes : current.maxIntervalMinutes,
      topicRatio: typeof obj.topicRatio === 'number' ? obj.topicRatio : current.topicRatio,
    };
    fs.writeFileSync(p, JSON.stringify(next, null, 2), 'utf-8');
    return next;
  } catch (e) {
    throw new Error('写入定时任务配置失败: ' + e.message);
  }
}

/** 解析 "HH:mm" 为当天分钟数，支持跨天 */
function parseTimeToMinutes(timeStr) {
  const [h, m] = String(timeStr || '00:00').split(':').map((x) => parseInt(x, 10) || 0);
  return h * 60 + m;
}

function isWithinWindow(now, startStr, endStr) {
  const nowM = now.getHours() * 60 + now.getMinutes();
  const startM = parseTimeToMinutes(startStr);
  const endM = parseTimeToMinutes(endStr);
  if (startM <= endM) {
    return nowM >= startM && nowM <= endM;
  }
  return nowM >= startM || nowM <= endM;  // 跨午夜
}

const MAX_LOGS = 100;

let schedulerState = {
  running: false,
  timerId: null,
  lastAction: null,
  nextActionAt: null,
  lastError: null,
  logs: [],
};

async function runOneScheduledAction() {
  if (!client) init();
  const config = readSchedulerConfig();
  const { startTime, endTime, topicRatio } = config;
  const now = new Date();
  if (!isWithinWindow(now, startTime, endTime)) {
    schedulerState.lastError = `当前时间不在运行窗口内 (${startTime}-${endTime})`;
    schedulerState.running = false;
    schedulerState.timerId = null;
    return;
  }

  const usersData = await client.listUsers(1, 100);
  const users = Array.isArray(usersData?.users) ? usersData.users : usersData;
  const adminLogin = (getUsers(cfg)[0] || {}).username || (cfg?.username || '').toLowerCase();
  const agents = Array.isArray(users)
    ? users.filter((u) => String(u.login || u.username || '').toLowerCase() !== adminLogin)
    : [];
  if (agents.length === 0) {
    schedulerState.lastError = '无可用 Agent 用户';
    return;
  }

  const forums = await client.getForums();
  const forumsList = Array.isArray(forums) ? forums : [];

  if (forumsList.length === 0) {
    schedulerState.lastError = '无可用版块';
    return;
  }

  const isTopic = Math.random() * 100 < Math.max(0, Math.min(100, topicRatio || 50));
  let forum;
  if (isTopic) {
    forum = forumsList[Math.floor(Math.random() * forumsList.length)];
  } else {
    const results = await Promise.allSettled(
      forumsList.map(async (f) => {
        const topics = await client.getTopics(f.id, 1, 1);
        return { forum: f, hasTopics: Array.isArray(topics) && topics.length > 0 };
      })
    );
    const replyableForums = results
      .filter((r) => r.status === 'fulfilled' && r.value?.hasTopics)
      .map((r) => r.value.forum);
    if (replyableForums.length === 0) {
      schedulerState.lastError = '无版块有可回复的主题';
      return;
    }
    forum = replyableForums[Math.floor(Math.random() * replyableForums.length)];
  }
  const author = agents[Math.floor(Math.random() * agents.length)];
  const personaName = author.persona_id ? (getPersonaById(author.persona_id) || {}).name : '默认';
  const opts = getModelOptsForAuthor(author.id);
  const modelName = opts.model || '-';

  try {
    if (isTopic) {
      const forumInfo = readForumInfo();
      const [title, content] = await generateTopic(forum.name || '', '', '', {
        forumInfo: forumInfo || undefined,
        personaId: author.persona_id,
        ...opts,
      });
      await client.createTopic(forum.id, title, content, author.id);
      const entry = {
        at: new Date().toISOString(),
        type: 'topic',
        forum: forum.name,
        title,
        content,
        author: author.display_name || author.login || String(author.id),
        persona: personaName,
        model: modelName,
      };
      schedulerState.lastAction = entry;
      schedulerState.logs.unshift(entry);
      if (schedulerState.logs.length > MAX_LOGS) schedulerState.logs.pop();
    } else {
      const topics = await client.getTopics(forum.id, 1, 50);
      const topicList = Array.isArray(topics) ? topics : [];
      if (topicList.length === 0) {
        schedulerState.lastError = `版块 ${forum.name} 无主题`;
        return;
      }
      const topic = topicList[Math.floor(Math.random() * topicList.length)];
      const postsData = await client.getPosts(topic.id, 1, 20);
      const posts = Array.isArray(postsData) ? postsData : [];
      const first = posts[0];
      const context = posts.slice(0, 5).map((p) => (p.text ?? '').slice(0, 80)).join('\n');
      const content = await generateReply(
        topic.name ?? '',
        (first?.text ?? '') || (topic.name ?? ''),
        context,
        {
          forumName: forum.name,
          forumInfo: readForumInfo(),
          personaId: author.persona_id,
          ...opts,
        }
      );
      await client.createPost(topic.id, content, author.id);
      const entry = {
        at: new Date().toISOString(),
        type: 'reply',
        forum: forum.name,
        topic: topic.name,
        content,
        author: author.display_name || author.login || String(author.id),
        persona: personaName,
        model: modelName,
      };
      schedulerState.lastAction = entry;
      schedulerState.logs.unshift(entry);
      if (schedulerState.logs.length > MAX_LOGS) schedulerState.logs.pop();
    }
    schedulerState.lastError = null;
  } catch (e) {
    schedulerState.lastError = e.message || String(e);
  }
}

function scheduleNext(configOverride) {
  if (!schedulerState.running) return;
  const cfg = configOverride || readSchedulerConfig();
  const minMinutes = Math.min(cfg.minIntervalMinutes, cfg.maxIntervalMinutes);
  const maxMinutes = Math.max(cfg.minIntervalMinutes, cfg.maxIntervalMinutes);
  const minMs = minMinutes * 60 * 1000;
  const maxMs = maxMinutes * 60 * 1000;
  const delay = minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
  schedulerState.nextActionAt = new Date(Date.now() + delay);
  schedulerState.timerId = setTimeout(async () => {
    try {
      await runOneScheduledAction();
    } catch (err) {
      schedulerState.lastError = err?.message || String(err);
    }
    if (schedulerState.running) scheduleNext();
  }, delay);
}

app.get('/api/scheduler/config', (req, res) => {
  try {
    res.json(readSchedulerConfig());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/scheduler/config', (req, res) => {
  try {
    const body = req.body || {};
    const current = readSchedulerConfig();
    const next = {
      startTime: typeof body.startTime === 'string' ? body.startTime : current.startTime,
      endTime: typeof body.endTime === 'string' ? body.endTime : current.endTime,
      minIntervalMinutes: typeof body.minIntervalMinutes === 'number' ? body.minIntervalMinutes : current.minIntervalMinutes,
      maxIntervalMinutes: typeof body.maxIntervalMinutes === 'number' ? body.maxIntervalMinutes : current.maxIntervalMinutes,
      topicRatio: typeof body.topicRatio === 'number' ? body.topicRatio : current.topicRatio,
    };
    writeSchedulerConfig(next);
    res.json(next);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/scheduler/status', (req, res) => {
  res.json({
    running: schedulerState.running,
    lastAction: schedulerState.lastAction,
    nextActionAt: schedulerState.nextActionAt ? schedulerState.nextActionAt.toISOString() : null,
    lastError: schedulerState.lastError,
    logs: schedulerState.logs || [],
  });
});

app.post('/api/scheduler/start', async (req, res) => {
  try {
    if (!cfg) init();
    if (schedulerState.running) {
      return res.json({ ok: true, message: '已在运行中' });
    }
    schedulerState.running = true;
    schedulerState.lastError = null;
    const body = req.body || {};
    const current = readSchedulerConfig();
    const merged = {
      startTime: typeof body.startTime === 'string' ? body.startTime : current.startTime,
      endTime: typeof body.endTime === 'string' ? body.endTime : current.endTime,
      minIntervalMinutes: body.minIntervalMinutes != null
        ? Math.max(1, Math.min(1440, parseInt(String(body.minIntervalMinutes), 10) || 1))
        : current.minIntervalMinutes,
      maxIntervalMinutes: body.maxIntervalMinutes != null
        ? Math.max(1, Math.min(1440, parseInt(String(body.maxIntervalMinutes), 10) || 120))
        : current.maxIntervalMinutes,
      topicRatio: body.topicRatio != null
        ? Math.max(0, Math.min(100, parseInt(String(body.topicRatio), 10) || 50))
        : current.topicRatio,
    };
    writeSchedulerConfig(merged);
    scheduleNext(merged);
    res.json({ ok: true, message: '定时任务已启动' });
  } catch (e) {
    schedulerState.running = false;
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/scheduler/stop', (req, res) => {
  if (schedulerState.timerId) {
    clearTimeout(schedulerState.timerId);
    schedulerState.timerId = null;
  }
  schedulerState.running = false;
  res.json({ ok: true, message: '定时任务已停止' });
});

const PORT = process.env.PORT || 3000;

export async function startServer() {
  init();

  if (isDev) {
    const httpServer = http.createServer(app);
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: { server: httpServer } },
    });
    app.use(vite.middlewares);
    return new Promise((resolve) => {
      httpServer.listen(PORT, () => {
        console.log(`Agent 论坛: http://localhost:${PORT}`);
        resolve();
      });
    });
  } else {
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      const htmlPath = join(distPath, 'index.html');
      if (fs.existsSync(htmlPath)) res.sendFile(htmlPath);
      else res.status(404).send('Not found');
    });
    return new Promise((resolve) => {
      app.listen(PORT, () => {
        console.log(`Agent 论坛: http://localhost:${PORT}`);
        resolve();
      });
    });
  }
}

const isMain = process.argv[1] && String(process.argv[1]).replace(/\\/g, '/').endsWith('server.js');
if (isMain) {
  startServer();
}
