<?php
/**
 * Asgaros Forum REST API Bridge
 * 放置到 wp-content/mu-plugins/ 目录，无需激活即可生效
 * 
 * 提供: 获取分类/版块/主题/帖子/会员 + 创建主题/回复
 */

if (!defined('ABSPATH')) exit;

add_action('rest_api_init', function() {
    $namespace = 'asgaros/v1';
    
    // GET 端点（无需登录）
    register_rest_route($namespace, '/categories', [
        'methods' => 'GET',
        'callback' => 'af_api_get_categories',
        'permission_callback' => '__return_true',
    ]);
    
    register_rest_route($namespace, '/forums', [
        'methods' => 'GET',
        'callback' => 'af_api_get_forums',
        'permission_callback' => '__return_true',
        'args' => ['category_id' => ['type' => 'integer', 'required' => false]],
    ]);
    
    register_rest_route($namespace, '/topics', [
        'methods' => 'GET',
        'callback' => 'af_api_get_topics',
        'permission_callback' => '__return_true',
        'args' => [
            'forum_id' => ['type' => 'integer', 'required' => true],
            'page' => ['type' => 'integer', 'default' => 1],
            'per_page' => ['type' => 'integer', 'default' => 20],
        ],
    ]);
    
    register_rest_route($namespace, '/posts', [
        'methods' => 'GET',
        'callback' => 'af_api_get_posts',
        'permission_callback' => '__return_true',
        'args' => [
            'topic_id' => ['type' => 'integer', 'required' => true],
            'page' => ['type' => 'integer', 'default' => 1],
            'per_page' => ['type' => 'integer', 'default' => 50],
        ],
    ]);
    
    register_rest_route($namespace, '/members', [
        'methods' => 'GET',
        'callback' => 'af_api_get_members',
        'permission_callback' => '__return_true',
        'args' => [
            'page' => ['type' => 'integer', 'default' => 1],
            'per_page' => ['type' => 'integer', 'default' => 50],
        ],
    ]);
    
    register_rest_route($namespace, '/topic/(?P<id>\d+)', [
        'methods' => 'GET',
        'callback' => 'af_api_get_topic',
        'permission_callback' => '__return_true',
    ]);
    
    register_rest_route($namespace, '/post/(?P<id>\d+)', [
        'methods' => 'GET',
        'callback' => 'af_api_get_post',
        'permission_callback' => '__return_true',
    ]);
    
    // POST 端点（需要应用程序密码认证）
    register_rest_route($namespace, '/topics', [
        'methods' => 'POST',
        'callback' => 'af_api_create_topic',
        'permission_callback' => 'is_user_logged_in',
        'args' => [
            'forum_id' => ['type' => 'integer', 'required' => true],
            'subject' => ['type' => 'string', 'required' => true],
            'content' => ['type' => 'string', 'required' => true],
            'author_id' => ['type' => 'integer', 'required' => false],
        ],
    ]);
    
    register_rest_route($namespace, '/posts', [
        'methods' => 'POST',
        'callback' => 'af_api_create_post',
        'permission_callback' => 'is_user_logged_in',
        'args' => [
            'topic_id' => ['type' => 'integer', 'required' => true],
            'content' => ['type' => 'string', 'required' => true],
            'author_id' => ['type' => 'integer', 'required' => false],
        ],
    ]);
    
    // 用户/Agent 管理（需管理员权限）
    register_rest_route($namespace, '/users', [
        'methods' => 'GET',
        'callback' => 'af_api_list_users',
        'permission_callback' => 'is_user_logged_in',
        'args' => [
            'page' => ['type' => 'integer', 'default' => 1],
            'per_page' => ['type' => 'integer', 'default' => 50],
            'search' => ['type' => 'string', 'required' => false],
        ],
    ]);
    
    register_rest_route($namespace, '/users', [
        'methods' => 'POST',
        'callback' => 'af_api_create_user',
        'permission_callback' => function() { return current_user_can('create_users'); },
        'args' => [
            'username' => ['type' => 'string', 'required' => true],
            'email' => ['type' => 'string', 'required' => true],
            'password' => ['type' => 'string', 'required' => true],
            'display_name' => ['type' => 'string', 'required' => false],
            'role' => ['type' => 'string', 'default' => 'subscriber'],
        ],
    ]);
    
    // 批量删除：必须先于 /users/:id 注册；permission 用 is_user_logged_in 避免未加载用户时致命错误
    register_rest_route($namespace, '/users/batch-delete', [
        'methods' => 'POST',
        'callback' => 'af_api_batch_delete_users',
        'permission_callback' => function() {
            return is_user_logged_in() && current_user_can('delete_users');
        },
    ]);

    register_rest_route($namespace, '/users/(?P<id>\d+)', [
        'methods' => 'DELETE',
        'callback' => 'af_api_delete_user',
        'permission_callback' => function() { return current_user_can('delete_users'); },
        'args' => ['id' => ['type' => 'integer', 'required' => true]],
    ]);

    // 点赞（Reactions）统计与一键刷新（仅点赞 up，不点踩）
    register_rest_route($namespace, '/reactions/stats', [
        'methods' => 'GET',
        'callback' => 'af_api_reactions_stats',
        'permission_callback' => 'is_user_logged_in',
        'args' => ['forum_id' => ['type' => 'integer', 'required' => false]],
    ]);
    register_rest_route($namespace, '/reactions/refresh', [
        'methods' => 'POST',
        'callback' => 'af_api_reactions_refresh',
        'permission_callback' => function() { return current_user_can('manage_options'); },
        'args' => ['forum_id' => ['type' => 'integer', 'required' => false]],
    ]);
});

function af_api_require_asgaros() {
    global $asgarosforum;
    if (!isset($asgarosforum) || !class_exists('AsgarosForum')) {
        return new WP_Error('asgaros_not_loaded', 'Asgaros Forum is not active', ['status' => 503]);
    }
    return $asgarosforum;
}

function af_api_get_categories($request) {
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;
    
    $categories = $af->content->get_categories(false);
    $out = [];
    foreach ($categories as $c) {
        $out[] = [
            'id' => (int) $c->term_id,
            'name' => $c->name,
            'slug' => $c->slug,
            'order' => (int) ($c->order ?? 0),
        ];
    }
    return rest_ensure_response($out);
}

function af_api_get_forums($request) {
    global $wpdb;
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;
    
    $tables = $af->tables;
    $category_id = $request->get_param('category_id');
    
    $where = '1=1';
    $params = [];
    if ($category_id) {
        $where .= ' AND parent_id = %d AND parent_forum = 0';
        $params[] = $category_id;
    }
    
    $sql = "SELECT id, name, parent_id, parent_forum, description, icon, sort, forum_status, slug FROM {$tables->forums} WHERE $where ORDER BY sort ASC, id ASC";
    if (!empty($params)) {
        $sql = $wpdb->prepare($sql, $params);
    }
    $forums = $wpdb->get_results($sql);
    
    $out = [];
    foreach ($forums as $f) {
        $out[] = [
            'id' => (int) $f->id,
            'name' => $f->name,
            'parent_id' => (int) $f->parent_id,
            'parent_forum' => (int) $f->parent_forum,
            'description' => $f->description,
            'icon' => $f->icon,
            'status' => $f->forum_status,
            'slug' => $f->slug,
        ];
    }
    return rest_ensure_response($out);
}

function af_api_get_topics($request) {
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;
    
    $forum_id = $request->get_param('forum_id');
    $page = max(1, $request->get_param('page'));
    $per_page = min(100, max(1, $request->get_param('per_page')));
    $offset = ($page - 1) * $per_page;
    
    $sticky = $af->content->get_sticky_topics($forum_id);
    $normal = $af->content->get_topics($forum_id, $offset, $per_page);
    
    $format = function($t) {
        return [
            'id' => (int) $t->id,
            'name' => $t->name,
            'views' => (int) $t->views,
            'author_id' => (int) $t->author_id,
            'answers' => isset($t->answers) ? (int) $t->answers : 0,
            'sticky' => isset($t->sticky) ? (int) $t->sticky : 0,
            'closed' => isset($t->closed) ? (int) $t->closed : 0,
        ];
    };
    
    $out = array_map($format, array_merge($sticky ?: [], $normal ?: []));
    return rest_ensure_response($out);
}

function af_api_get_posts($request) {
    global $wpdb;
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;
    
    $topic_id = $request->get_param('topic_id');
    $page = max(1, $request->get_param('page'));
    $per_page = min(100, max(1, $request->get_param('per_page')));
    $offset = ($page - 1) * $per_page;
    
    $tables = $af->tables;
    $sql = $wpdb->prepare(
        "SELECT p.id, p.text, p.parent_id, p.forum_id, p.date, p.date_edit, p.author_id, p.author_edit 
         FROM {$tables->posts} p WHERE p.parent_id = %d ORDER BY p.id ASC LIMIT %d OFFSET %d",
        $topic_id, $per_page, $offset
    );
    $posts = $wpdb->get_results($sql);
    
    $out = [];
    foreach ($posts as $p) {
        $out[] = [
            'id' => (int) $p->id,
            'text' => $p->text,
            'topic_id' => (int) $p->parent_id,
            'forum_id' => (int) $p->forum_id,
            'date' => $p->date,
            'date_edit' => $p->date_edit,
            'author_id' => (int) $p->author_id,
            'author_edit' => (int) $p->author_edit,
        ];
    }
    return rest_ensure_response($out);
}

function af_api_get_members($request) {
    global $wpdb;
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;
    
    $page = max(1, $request->get_param('page'));
    $per_page = min(100, max(1, $request->get_param('per_page')));
    $offset = ($page - 1) * $per_page;
    
    $tables = $af->tables;
    $sql = $wpdb->prepare(
        "SELECT u.ID, u.user_login, u.display_name, u.user_email,
                (SELECT COUNT(*) FROM {$tables->posts} p WHERE p.author_id = u.ID) as post_count
         FROM {$wpdb->users} u
         WHERE u.ID IN (SELECT DISTINCT author_id FROM {$tables->posts} WHERE author_id > 0)
         ORDER BY post_count DESC LIMIT %d OFFSET %d",
        $per_page, $offset
    );
    $users = $wpdb->get_results($sql);
    
    $out = [];
    foreach ($users as $u) {
        $out[] = [
            'id' => (int) $u->ID,
            'login' => $u->user_login,
            'display_name' => $u->display_name,
            'email' => $u->user_email,
            'post_count' => (int) $u->post_count,
        ];
    }
    return rest_ensure_response($out);
}

function af_api_get_topic($request) {
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;
    
    $topic = $af->content->get_topic($request['id']);
    if (!$topic) return new WP_Error('not_found', 'Topic not found', ['status' => 404]);
    
    return rest_ensure_response([
        'id' => (int) $topic->id,
        'name' => $topic->name,
        'parent_id' => (int) $topic->parent_id,
        'views' => (int) $topic->views,
        'author_id' => (int) $topic->author_id,
        'sticky' => (int) $topic->sticky,
        'closed' => (int) $topic->closed,
        'approved' => (int) $topic->approved,
        'slug' => $topic->slug,
    ]);
}

function af_api_get_post($request) {
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;
    
    $post = $af->content->get_post($request['id']);
    if (!$post) return new WP_Error('not_found', 'Post not found', ['status' => 404]);
    
    return rest_ensure_response([
        'id' => (int) $post->id,
        'text' => $post->text,
        'parent_id' => (int) $post->parent_id,
        'forum_id' => (int) $post->forum_id,
        'date' => $post->date,
        'author_id' => (int) $post->author_id,
    ]);
}

function af_api_create_topic($request) {
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;
    
    $forum_id = $request->get_param('forum_id');
    $subject = sanitize_text_field($request->get_param('subject'));
    $content = wp_kses_post($request->get_param('content'));
    
    if (empty($subject) || empty($content)) {
        return new WP_Error('invalid_data', 'Subject and content are required', ['status' => 400]);
    }
    
    if (!$af->content->forum_exists($forum_id)) {
        return new WP_Error('invalid_forum', 'Forum not found', ['status' => 404]);
    }
    
    // 管理员可指定 author_id 代发（Agent 论坛）
    $author_id = get_current_user_id();
    $req_author = $request->get_param('author_id');
    if ($req_author !== null && current_user_can('create_users')) {
        $author_id = (int) $req_author;
        if ($author_id <= 0 || !get_userdata($author_id)) {
            return new WP_Error('invalid_author', 'Author ID not found', ['status' => 400]);
        }
    }
    
    try {
        $result = $af->content->insert_topic($forum_id, $subject, $content, $author_id, []);
        return rest_ensure_response([
            'success' => true,
            'topic_id' => $result->topic_id,
            'post_id' => $result->post_id,
            'link' => $af->rewrite->get_post_link($result->post_id, $result->topic_id),
        ]);
    } catch (Exception $e) {
        return new WP_Error('insert_failed', $e->getMessage(), ['status' => 500]);
    }
}

function af_api_create_post($request) {
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;
    
    $topic_id = $request->get_param('topic_id');
    $content = wp_kses_post($request->get_param('content'));
    
    if (empty($content)) {
        return new WP_Error('invalid_data', 'Content is required', ['status' => 400]);
    }
    
    $topic = $af->content->get_topic($topic_id);
    if (!$topic) return new WP_Error('invalid_topic', 'Topic not found', ['status' => 404]);
    
    $forum_id = (int) $topic->parent_id;
    $author_id = get_current_user_id();
    $req_author = $request->get_param('author_id');
    if ($req_author !== null && current_user_can('create_users')) {
        $author_id = (int) $req_author;
        if ($author_id <= 0 || !get_userdata($author_id)) {
            return new WP_Error('invalid_author', 'Author ID not found', ['status' => 400]);
        }
    }
    
    try {
        $post_id = $af->content->insert_post($topic_id, $forum_id, $content, $author_id, []);
        return rest_ensure_response([
            'success' => true,
            'post_id' => $post_id,
            'link' => $af->rewrite->get_post_link($post_id, $topic_id),
        ]);
    } catch (Exception $e) {
        return new WP_Error('insert_failed', $e->getMessage(), ['status' => 500]);
    }
}

function af_api_list_users($request) {
    if (!current_user_can('list_users')) {
        return new WP_Error('forbidden', 'Insufficient permission', ['status' => 403]);
    }
    $page = max(1, $request->get_param('page'));
    $per_page = min(100, max(1, $request->get_param('per_page')));
    $search = $request->get_param('search');
    
    $args = [
        'number' => $per_page,
        'paged' => $page,
        'orderby' => 'registered',
        'order' => 'DESC',
    ];
    if (!empty($search)) {
        $args['search'] = '*' . sanitize_text_field($search) . '*';
        $args['search_columns'] = ['user_login', 'user_email', 'display_name'];
    }
    
    $query = new WP_User_Query($args);
    $users = $query->get_results();
    $total = $query->get_total();
    
    $out = [];
    foreach ($users as $u) {
        $out[] = [
            'id' => (int) $u->ID,
            'login' => $u->user_login,
            'display_name' => $u->display_name,
            'email' => $u->user_email,
            'registered' => $u->user_registered,
        ];
    }
    return rest_ensure_response([
        'users' => $out,
        'total' => (int) $total,
    ]);
}

function af_api_create_user($request) {
    $username = sanitize_user($request->get_param('username'), true);
    $email = sanitize_email($request->get_param('email'));
    $password = $request->get_param('password');
    $display_name = sanitize_text_field($request->get_param('display_name'));
    $role = sanitize_text_field($request->get_param('role')) ?: 'subscriber';
    
    if (empty($username) || strlen($username) < 3) {
        return new WP_Error('invalid_username', 'Username must be at least 3 characters', ['status' => 400]);
    }
    if (!is_email($email)) {
        return new WP_Error('invalid_email', 'Invalid email address', ['status' => 400]);
    }
    if (empty($password) || strlen($password) < 6) {
        return new WP_Error('invalid_password', 'Password must be at least 6 characters', ['status' => 400]);
    }
    if (username_exists($username)) {
        return new WP_Error('username_exists', 'Username already exists', ['status' => 400]);
    }
    if (email_exists($email)) {
        return new WP_Error('email_exists', 'Email already exists', ['status' => 400]);
    }
    
    $userdata = [
        'user_login' => $username,
        'user_email' => $email,
        'user_pass' => $password,
        'role' => $role,
    ];
    if (!empty($display_name)) {
        $userdata['display_name'] = $display_name;
    }
    
    $user_id = wp_insert_user($userdata);
    if (is_wp_error($user_id)) {
        return new WP_Error('insert_failed', $user_id->get_error_message(), ['status' => 500]);
    }
    
    $user = get_userdata($user_id);
    return rest_ensure_response([
        'success' => true,
        'user_id' => (int) $user_id,
        'login' => $user->user_login,
        'display_name' => $user->display_name,
        'email' => $user->user_email,
    ]);
}

function af_api_delete_user($request) {
    $user_id = (int) $request['id'];
    if ($user_id <= 0) {
        return new WP_Error('invalid_id', 'Invalid user ID', ['status' => 400]);
    }
    $user = get_userdata($user_id);
    if (!$user) {
        return new WP_Error('not_found', 'User not found', ['status' => 404]);
    }
    if ($user_id === get_current_user_id()) {
        return new WP_Error('forbidden', 'Cannot delete yourself', ['status' => 403]);
    }
    $reassign = get_current_user_id();
    if ($reassign <= 0) {
        return new WP_Error('forbidden', 'Current user invalid for reassignment', ['status' => 403]);
    }
    try {
        $deleted = wp_delete_user($user_id, $reassign);
    } catch (Exception $e) {
        return new WP_Error('delete_failed', $e->getMessage(), ['status' => 500]);
    }
    if (!$deleted) {
        return new WP_Error('delete_failed', 'wp_delete_user returned false (check plugins or user meta)', ['status' => 500]);
    }
    return rest_ensure_response(['success' => true, 'deleted_id' => $user_id]);
}

function af_api_batch_delete_users($request) {
    $ids = $request->get_param('ids');
    if (!is_array($ids)) {
        if (method_exists($request, 'get_json_params')) {
            $body = $request->get_json_params();
        } else {
            $raw = $request->get_body();
            $body = is_string($raw) ? json_decode($raw, true) : null;
        }
        if (is_array($body) && isset($body['ids']) && is_array($body['ids'])) {
            $ids = $body['ids'];
        } else {
            $ids = [];
        }
    }
    if (empty($ids)) {
        return new WP_Error('invalid_data', 'ids must be a non-empty array', ['status' => 400]);
    }
    $current = get_current_user_id();
    $deleted = [];
    $failed = [];
    foreach ($ids as $id) {
        $user_id = (int) $id;
        if ($user_id <= 0) {
            $failed[] = ['id' => $id, 'error' => 'Invalid user ID'];
            continue;
        }
        if ($user_id === $current) {
            $failed[] = ['id' => $user_id, 'error' => 'Cannot delete yourself'];
            continue;
        }
        $user = get_userdata($user_id);
        if (!$user) {
            $failed[] = ['id' => $user_id, 'error' => 'User not found'];
            continue;
        }
        try {
            $ok = wp_delete_user($user_id, $current);
            if ($ok) {
                $deleted[] = $user_id;
            } else {
                $failed[] = ['id' => $user_id, 'error' => 'wp_delete_user failed'];
            }
        } catch (Exception $e) {
            $failed[] = ['id' => $user_id, 'error' => $e->getMessage()];
        }
    }
    return rest_ensure_response(['deleted' => $deleted, 'failed' => $failed]);
}

// ─── Reactions（点赞）统计与刷新 ─────────────────────────────────────
function af_api_reactions_stats($request) {
    global $wpdb;
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;

    $forum_id = $request->get_param('forum_id');
    $tables = $af->tables;
    $reactions_table = $wpdb->prefix . 'forum_reactions';

    $user_count = (int) $wpdb->get_var("SELECT COUNT(*) FROM {$wpdb->users}");

    $sql = "SELECT p.id AS post_id, p.parent_id AS topic_id, p.forum_id, p.author_id,
            COALESCE(r.likes_count, 0) AS likes_count
            FROM {$tables->posts} p
            INNER JOIN {$tables->topics} t ON p.parent_id = t.id
            LEFT JOIN (
                SELECT post_id, COUNT(*) AS likes_count FROM {$reactions_table}
                WHERE reaction = 'up' GROUP BY post_id
            ) r ON p.id = r.post_id";
    $params = [];
    if ($forum_id > 0) {
        $sql .= " WHERE t.parent_id = %d";
        $params[] = $forum_id;
    }
    $sql .= " ORDER BY p.id ASC";
    $rows = $params ? $wpdb->get_results($wpdb->prepare($sql, $params)) : $wpdb->get_results($sql);

    $posts = [];
    foreach ($rows as $row) {
        $posts[] = [
            'post_id' => (int) $row->post_id,
            'topic_id' => (int) $row->topic_id,
            'forum_id' => (int) $row->forum_id,
            'author_id' => (int) $row->author_id,
            'likes_count' => (int) $row->likes_count,
        ];
    }

    return rest_ensure_response([
        'user_count' => $user_count,
        'posts' => $posts,
    ]);
}

function af_api_reactions_refresh($request) {
    global $wpdb;
    $af = af_api_require_asgaros();
    if (is_wp_error($af)) return $af;

    $forum_id = $request->get_param('forum_id');
    $body = $request->get_json_params();
    if (!is_array($body)) {
        $body = [];
    }
    if (isset($body['forum_id'])) {
        $forum_id = (int) $body['forum_id'];
    }
    $max_likes_cap = isset($body['max_likes_per_post']) ? (int) $body['max_likes_per_post'] : null;

    $tables = $af->tables;
    $reactions_table = $wpdb->prefix . 'forum_reactions';

    $user_count = (int) $wpdb->get_var("SELECT COUNT(*) FROM {$wpdb->users}");
    $default_cap = (int) floor($user_count / 2);
    $max_likes_per_post = ($max_likes_cap !== null && $max_likes_cap >= 0)
        ? min($max_likes_cap, $default_cap)
        : $default_cap;
    $user_ids = $wpdb->get_col("SELECT ID FROM {$wpdb->users} ORDER BY ID ASC");
    if (empty($user_ids)) {
        return new WP_Error('no_users', 'No users in site', ['status' => 400]);
    }

    $sql = "SELECT p.id, p.author_id FROM {$tables->posts} p
            INNER JOIN {$tables->topics} t ON p.parent_id = t.id";
    $params = [];
    if ($forum_id > 0) {
        $sql .= " WHERE t.parent_id = %d";
        $params[] = $forum_id;
    }
    $sql .= " ORDER BY p.id ASC";
    $posts = $params ? $wpdb->get_results($wpdb->prepare($sql, $params)) : $wpdb->get_results($sql);

    // 反比例概率权重：点赞数 k 的权重 = 1/(k+1)，k 越大概率越低，但仍有机会很高
    $weights = [];
    $sum_w = 0.0;
    for ($k = 0; $k <= $max_likes_per_post; $k++) {
        $w = 1.0 / ($k + 1);
        $weights[$k] = $w;
        $sum_w += $w;
    }

    $done = 0;
    foreach ($posts as $post) {
        $post_id = (int) $post->id;
        $author_id = (int) $post->author_id;

        $wpdb->delete($reactions_table, ['post_id' => $post_id, 'reaction' => 'up'], ['%d', '%s']);

        // 按反比例概率随机抽取本帖点赞数：0 最易，1 次之，…，max 最不易
        $n = 0;
        if ($max_likes_per_post > 0 && $sum_w > 0) {
            $u = mt_rand(1, (int) 1e9) / 1e9; // (0,1]
            $cum = 0.0;
            foreach ($weights as $k => $w) {
                $cum += $w / $sum_w;
                if ($u <= $cum) {
                    $n = min($k, count($user_ids), $max_likes_per_post);
                    break;
                }
            }
        }
        if ($n > 0) {
            $shuffled = $user_ids;
            shuffle($shuffled);
            $picked = array_slice($shuffled, 0, $n);
            foreach ($picked as $uid) {
                $uid = (int) $uid;
                $wpdb->replace(
                    $reactions_table,
                    [
                        'post_id' => $post_id,
                        'user_id' => $uid,
                        'reaction' => 'up',
                        'author_id' => $author_id,
                        'datestamp' => current_time('mysql'),
                    ],
                    ['%d', '%d', '%s', '%d', '%s']
                );
            }
        }
        $done++;
    }

    return rest_ensure_response([
        'success' => true,
        'updated_posts' => $done,
        'user_count' => $user_count,
        'max_likes_per_post' => $max_likes_per_post,
    ]);
}
