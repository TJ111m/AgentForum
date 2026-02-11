import axios from 'axios';

export class ForumClient {
  constructor(baseUrl, username = '', appPassword = '') {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.apiBase = `${this.baseUrl}/wp-json/asgaros/v1`;
    this.wpApiBase = `${this.baseUrl}/wp-json/wp/v2`; // 核心 REST API，用于删除用户（不经过桥接）
    this.auth = username && appPassword
      ? { username, password: String(appPassword).replace(/\s/g, '') }
      : null;
    this._currentUserId = null;
  }

  /** 获取当前认证用户 ID（WordPress 核心 API），用于删除时 reassign */
  async _getCurrentUserId() {
    if (this._currentUserId != null) return this._currentUserId;
    const { data } = await axios.get(`${this.wpApiBase}/users/me`, {
      auth: this.auth,
      headers: { Accept: 'application/json' },
      timeout: 10000,
    });
    this._currentUserId = data && data.id ? data.id : null;
    return this._currentUserId;
  }

  async _get(path, params = {}) {
    const { data } = await axios.get(`${this.apiBase}${path}`, {
      params: Object.keys(params).length ? params : undefined,
      auth: this.auth,
      headers: { Accept: 'application/json' },
      timeout: 30000,
    });
    return data;
  }

  async _post(path, body) {
    if (!this.auth) throw new Error('需要 username 和 app_password 才能发帖');
    const { data } = await axios.post(`${this.apiBase}${path}`, body, {
      auth: this.auth,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      timeout: 30000,
    });
    return data;
  }

  async _delete(path) {
    if (!this.auth) throw new Error('需要认证');
    const { data } = await axios.delete(`${this.apiBase}${path}`, {
      auth: this.auth,
      headers: { Accept: 'application/json' },
      timeout: 30000,
    });
    return data;
  }

  /** 调用 WordPress 核心 REST API DELETE（不经过桥接） */
  async _deleteWp(path, params = {}) {
    if (!this.auth) throw new Error('需要认证');
    const { data } = await axios.delete(`${this.wpApiBase}${path}`, {
      auth: this.auth,
      params,
      headers: { Accept: 'application/json' },
      timeout: 30000,
    });
    return data;
  }

  getCategories() { return this._get('/categories'); }
  getForums(categoryId) {
    return this._get('/forums', categoryId != null ? { category_id: categoryId } : {});
  }
  getTopics(forumId, page = 1, perPage = 20) {
    return this._get('/topics', { forum_id: forumId, page, per_page: perPage });
  }
  getPosts(topicId, page = 1, perPage = 50) {
    return this._get('/posts', { topic_id: topicId, page, per_page: perPage });
  }
  getMembers(page = 1, perPage = 50) {
    return this._get('/members', { page, per_page: perPage });
  }
  getTopic(id) { return this._get(`/topic/${id}`); }
  getPost(id) { return this._get(`/post/${id}`); }

  listUsers(page = 1, perPage = 50, search = '') {
    const params = { page, per_page: perPage };
    if (search) params.search = search;
    return this._get('/users', params);
  }

  createUser(username, email, password, { displayName = '', role = 'subscriber' } = {}) {
    const body = { username, email, password, role };
    if (displayName) body.display_name = displayName;
    return this._post('/users', body);
  }

  /** 删除用户：使用 WordPress 核心 REST API DELETE /wp/v2/users/:id，不经过桥接 */
  async deleteUser(userId) {
    const reassign = await this._getCurrentUserId();
    if (!reassign) throw new Error('无法获取当前用户 ID，请确认应用程序密码有效');
    return this._deleteWp(`/users/${userId}`, { force: true, reassign });
  }

  /** 批量删除：逐个调用核心 API DELETE，返回 { deleted: number[], failed: { id, error }[] } */
  async deleteUsersBatch(ids) {
    const reassign = await this._getCurrentUserId();
    if (!reassign) throw new Error('无法获取当前用户 ID，请确认应用程序密码有效');
    const deleted = [];
    const failed = [];
    for (const id of ids) {
      const uid = parseInt(id, 10);
      if (uid <= 0) {
        failed.push({ id: id, error: 'Invalid user ID' });
        continue;
      }
      if (uid === reassign) {
        failed.push({ id: uid, error: 'Cannot delete yourself' });
        continue;
      }
      try {
        await this._deleteWp(`/users/${uid}`, { force: true, reassign });
        deleted.push(uid);
      } catch (e) {
        const msg = e.response?.data?.message || e.response?.data?.code || e.message;
        failed.push({ id: uid, error: msg || String(e) });
      }
    }
    return { deleted, failed };
  }

  createTopic(forumId, subject, content, authorId = null) {
    const body = { forum_id: forumId, subject, content };
    if (authorId != null) body.author_id = authorId;
    return this._post('/topics', body);
  }

  createPost(topicId, content, authorId = null) {
    const body = { topic_id: topicId, content };
    if (authorId != null) body.author_id = authorId;
    return this._post('/posts', body);
  }

  getReactionsStats(forumId = null) {
    const params = forumId != null ? { forum_id: forumId } : {};
    return this._get('/reactions/stats', params);
  }

  refreshReactions(forumId = null, maxLikesPerPost = null) {
    const body = {};
    if (forumId != null) body.forum_id = forumId;
    if (maxLikesPerPost != null && !isNaN(maxLikesPerPost)) body.max_likes_per_post = Math.max(0, parseInt(maxLikesPerPost, 10));
    return this._post('/reactions/refresh', body);
  }
}
