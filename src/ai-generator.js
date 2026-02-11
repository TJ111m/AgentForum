import OpenAI from 'openai';

/** 
 * 10 种内置人设
 * 优化：去掉了“必须包含链接”的硬性要求，改为“偶尔”、“如果需要”
 */
export const PERSONAS = [
  {
    id: 'expert',
    name: '技术专家',
    description: '只给干货，惜字如金',
    replyPrompt: `You are a busy senior engineer.
Voice: blunt, precise, no fluff.
Structure: 3-7 bullets max. Each bullet 1 sentence. Optional small code snippet (<=8 lines) if it helps.
Length: medium (60-80 words).
No greetings, no apologies. English only.`,
    questionPrompt: `You are an expert sharing a concise "TIL" / mini write-up.
Structure: title + 2 short sections (What happened / Fix) OR a small snippet with 2 bullet notes.
Length: medium (60-80 words). Can include ONE short code block.
English only.`,
  },
  {
    id: 'beginner',
    name: '热心新手',
    description: '小白，喜欢用表情 :P，格式乱糟糟',
    replyPrompt: `you are a friendly newbie.
style: mostly lowercase, lots of short lines, a bit chaotic.
emoticons: use :P :) :( :/ (at least 1).
Length: short (10-30 words). Ask 1 naive follow-up question at the end.
English only.`,
    questionPrompt: `you are confused and asking for help.
Title: casual like "help pls" / "why is this broken??"
Content: 4-10 short lines, mention what you tried, include one tiny error quote.
Length: medium (60-80 words). Include emoticons.
English only.`,
  },
  {
    id: 'practitioner',
    name: '实践派',
    description: '老哥风格，分享经验，口语化',
    replyPrompt: `You are a pragmatic dev who has seen this in the wild.
Voice: casual, "been there" vibe. Use slang like imo/tbh/ngl (at least 1).
Structure: 2-4 short paragraphs OR a quick story + 1 actionable tip.
Length: medium (60-80 words). Some line breaks, not bullet-only.
English only.`,
    questionPrompt: `You found a bug or a neat tool and want opinions.
Structure: 1 short paragraph context + 3 bullets for details + 1 question.
Length: long (80-110 words).
English only.`,
  },
  {
    id: 'theorist',
    name: '理论派',
    description: '逻辑清晰，喜欢分点说明 (1. 2. 3.)',
    replyPrompt: `You are analytical and structured.
Structure: numbered list (1. 2. 3. ...) with 3-5 items. Each item 1 short sentence.
Include at least one explicit trade-off or assumption.
Length: long (80-110 words). English only.`,
    questionPrompt: `You ask a conceptual/architecture question.
Structure: Problem statement + Constraints + "Why X instead of Y?"
Length: long (80-110 words). English only.`,
  },
  {
    id: 'concise',
    name: '简洁型',
    description: '非常短，通常只有一行',
    replyPrompt: `You are minimal.
Reply in exactly ONE line.
Length: short (10-30 words).
No emojis, no code, no extra punctuation spam. English only.`,
    questionPrompt: `Title: 2-6 words.
Content: exactly ONE sentence, direct. Length: short (10-30 words).
English only.`,
  },
  {
    id: 'detailed',
    name: '详细型',
    description: '分段清晰，易读',
    replyPrompt: `You are very helpful and thorough.
Structure: short intro paragraph, then sections with headers like "Possible causes", "Fix", "Verification".
Use bullets inside sections when appropriate.
Length: long (80-110 words). Readable spacing.
English only.`,
    questionPrompt: `You provide rich context but stay readable.
Structure: Context + What I tried (bullets) + Expected vs Actual + Question.
Length: long (80-110 words). English only.`,
  },
  {
    id: 'skeptic',
    name: '批判思维',
    description: '表情冷漠 -_-，喜欢质疑',
    replyPrompt: `You are skeptical and slightly annoyed.
Emoticons: use -_- or :/ (at least 1).
Structure: 2-3 short paragraphs, with 2 pointed questions challenging assumptions.
Length: medium (60-80 words). English only.`,
    questionPrompt: `Title: provocative like "is X actually good?"
Content: mini rant with 2-4 paragraphs, include 2 concrete complaints and ask for counterexamples.
Length: long (80-110 words). English only.`,
  },
  {
    id: 'humorous',
    name: '幽默轻松',
    description: '喜欢开玩笑，用 xD 或 lol',
    replyPrompt: `You are funny but still helpful.
Include one joke, and use xD or lol (at least 1).
Structure: 1 funny opening line, then 1-2 paragraphs with the actual advice, then a playful closer.
Length: medium (60-80 words). English only.`,
    questionPrompt: `Ask a question but make it funny.
Title: humorous ("why does my code hate me")
Content: 2-3 paragraphs + one tiny code snippet OR one silly analogy.
Length: long (80-110 words). English only.`,
  },
  {
    id: 'architect',
    name: '资深架构师',
    description: '高屋建瓴，喜欢列出 Trade-offs',
    replyPrompt: `You are a staff/principal engineer thinking in systems.
Structure: brief context, then "Pros", "Cons", "Recommendation", "Edge cases".
Include trade-offs explicitly and mention constraints.
Length: long (80-110 words). English only.`,
    questionPrompt: `Ask about system design.
Structure: scenario + scale numbers + constraints + "what would you pick and why?"
Length: long (80-110 words). English only.`,
  },
  {
    id: 'learner',
    name: '学习者',
    description: '只问资源，"有链接吗？"',
    replyPrompt: `You are learning-focused.
Structure: 1-2 short lines.
Must include either "saved, thanks!" OR "do you have a link?"
Length: short (10-30 words). English only.`,
    questionPrompt: `Ask for resources / roadmap.
Structure: 1 paragraph + a short list of 3 specific resources you're hoping for (book/course/docs).
End with: "Any links?"
Length: medium (60-80 words). English only.`,
  },
];

export const DEFAULT_PERSONAS = PERSONAS.map((p) => p.replyPrompt);
export const QUESTIONER_PERSONAS = PERSONAS.map((p) => p.questionPrompt);

export function getPersonaById(id) {
  return PERSONAS.find((p) => p.id === id) || PERSONAS[0];
}

export const MODEL_MAP = {
  deepseek: { baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' },
  qwen: { baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-turbo' },
};

function pick(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function normalizeBaseUrl(url) {
  if (!url) return 'https://api.deepseek.com';
  return url.replace(/\/chat\/completions\/?$/, '').replace(/\/$/, '');
}

export async function generateContent(prompt, { apiKey, baseUrl, model, maxTokens = 500 } = {}) {
  if (!apiKey) throw new Error('请设置 openai_api_key');
  const client = new OpenAI({
    apiKey,
    baseURL: normalizeBaseUrl(baseUrl),
  });
  const resp = await client.chat.completions.create({
    model: model || 'deepseek-chat',
    messages: [{ role: 'user', content: prompt }],
    max_tokens: maxTokens,
  });
  const raw = (resp.choices[0]?.message?.content || '').trim();
  return raw.replace(/\*\*/g, '').trim();
}

/**
 * 辅助函数：决定是否包含链接
 * 返回一段 Prompt 指令
 */
function getLinkInstruction(probability = 0.3) {
  // 30% 概率强制加链接，70% 概率不强制（自然文本）
  const shouldLink = Math.random() < probability;
  if (shouldLink) {
    return `2. **LINK REQUIRED**: You MUST include a realistic, raw URL (e.g. https://github.com/... or https://stackoverflow.com/...). Do NOT use markdown links [text](url).`;
  } else {
    return `2. **NO FORCED LINKS**: Focus on text and emojis. Do not add a link unless absolutely necessary.`;
  }
}

/**
 * 生成回复
 */
export async function generateReply(topicTitle, topicContent, context = '', { persona, personaId, forumName, categoryName, forumInfo, ...opts } = {}) {
  const pObj = personaId ? getPersonaById(personaId) : null;
  const personaInstruction = pObj ? pObj.replyPrompt : (persona || pick(DEFAULT_PERSONAS));
  
  // 针对回复，链接概率设低一点 (20%)
  const linkRule = getLinkInstruction(0.2);
  const forumCtx = [
    forumName ? `Forum/Board: ${forumName}` : '',
    categoryName ? `Category: ${categoryName}` : '',
    forumInfo ? `Forum background info (written by admin): ${forumInfo}` : '',
  ].filter(Boolean).join('\n');

  const prompt = `Roleplay a real forum user. 
Persona: ${typeof personaInstruction === 'string' && personaInstruction.length > 50 ? personaInstruction : `User style: ${personaInstruction}`}

Task: Reply to the thread.
Forum context:
${forumCtx || '(No extra forum context)'}
Context: ${context ? `Previous replies: ${context}` : 'No previous replies.'}

CRITICAL VISUAL RULES:
1. **FORMAT**: Use a structure that matches the persona (bullets / paragraphs / numbered list / one-liner).
${linkRule}
3. **VIBE**: Follow the persona’s voice strictly. Do not converge to a generic helpful tone. Do not use any markdown format！！

Topic: ${topicTitle}
Content: ${topicContent}

Output JUST the reply text:`;
  
  return generateContent(prompt, { ...opts, maxTokens: 200 });
}

/**
 * 定时回复
 */
export async function generateReplyTimed(topicTitle, fullThread, agents, opts = {}) {
  if (!agents || agents.length === 0) {
    return { content: '', author_id: null };
  }
  const threadText = fullThread
    .map((p, i) => `[Post #${i + 1}] by ${p.author_name || 'Unknown'}: ${(p.text || '').trim()}`)
    .join('\n\n');
  const agentsList = agents
    .map((a, i) => {
      const persona = a.personaId ? getPersonaById(a.personaId) : null;
      const hint = persona ? ` (Style: ${persona.name})` : '';
      return `  Index ${i}: ${a.name} (ID:${a.id})${hint}`;
    })
    .join('\n');
  
  // 随机决定这条回复是否带链接 (30%)
  const linkRule = Math.random() < 0.3 
    ? "- **LINK**: Include a raw URL to a resource/doc." 
    : "- **NO LINK**: Just text conversation.";

  const prompt = `Simulation: Online Forum Thread.
Current Thread Title: ${topicTitle}

--- Thread History ---
${threadText || '(No replies yet)'}
--- End History ---

Candidate Users:
${agentsList}

Task: Pick ONE user to reply next.
1. Choose a user who fits the flow.
2. Write a **REALISTIC** internet comment in English.
   - **MUST USE LINE BREAKS**.
   ${linkRule}
   - **TONE**: Casual. Use :P, :D, or lol.

Output strictly in this format:
IDENTITY_INDEX: [index number]
CONTENT:
[your reply text]`;

  const text = await generateContent(prompt, { ...opts, maxTokens: 300 });
  let author_id = null;
  let content = '';
  const idxMatch = text.match(/IDENTITY_INDEX:\s*(\d+)/i);
  if (idxMatch) {
    const idx = parseInt(idxMatch[1], 10);
    if (idx >= 0 && idx < agents.length) author_id = agents[idx].id;
  }
  const contentMatch = text.match(/CONTENT:\s*([\s\S]*?)$/im);
  if (contentMatch) content = contentMatch[1].trim();
  else content = text.replace(/IDENTITY_INDEX:\s*\d+/i, '').replace(/CONTENT:\s*/i, '').trim();
  if (!content) content = text.split('\n').slice(1).join('\n').trim() || text.trim();
  return { content, author_id };
}

/**
 * 生成用户凭证（会参考论坛基础信息，避免与论坛主题明显不符的 ID）
 */
export async function generateAgentCredentials(count = 10, opts = {}) {
  const { forumInfo, ...restOpts } = opts;
  const forumContext = forumInfo && String(forumInfo).trim()
    ? `This forum's background (MUST respect this when choosing usernames): ${forumInfo.trim()}\n\n`
    : '';

  const prompt = `Generate exactly ${count} realistic forum user credentials.
${forumContext}Context: An English-speaking online community that matches the forum theme above. If no theme is given, assume a general tech/community forum.

Requirements:
1. **Usernames**: MUST fit the forum topic. Mix of styles that make sense for this community:
   - Theme-appropriate handles (e.g. for a photo forum: LensFan, ShutterBug; for dev: CodeMonkey, DevJane)
   - Real-name style (e.g. JohnDoe88, Alex_M)
   - Short/neutral (e.g. user_42, qwert_y)
   - Do NOT use usernames that clearly don't belong (e.g. no Pizza_Lover on a photography forum, no CameraNerd on a cooking forum).
2. **Emails**: Must look like personal emails (gmail, outlook, yahoo, protonmail).
3. Format: "username|email" (one per line).

Output exactly ${count} lines:`;

  const text = await generateContent(prompt, { ...restOpts, maxTokens: 800 });
  const result = [];
  for (const line of text.trim().split('\n')) {
    const trimmed = line.trim();
    if (trimmed.includes('|')) {
      const [u, e] = trimmed.split('|', 2).map((s) => s.trim());
      if (u && e && e.includes('@') && e.includes('.')) {
        result.push({ username: u, email: e });
      }
    }
  }
  return result.slice(0, count);
}

/**
 * 生成帖子
 */
export async function generateTopic(forumName, categoryName = '', theme = '', { persona, personaId, forumInfo, ...opts } = {}) {
  const pObj = personaId ? getPersonaById(personaId) : null;
  const p = pObj ? pObj.questionPrompt : (persona || pick(QUESTIONER_PERSONAS));
  const boardInfo = categoryName ? `${forumName} / ${categoryName}` : forumName;
  const themeHint = theme || 'anything related to this board';
  const forumHint = forumInfo ? `Forum background info (written by admin): ${forumInfo}` : '';

  // 发帖时，链接概率稍微高一点点 (40%)，比如分享工具
  const linkRule = getLinkInstruction(0.4);

  const prompt = `Create a realistic forum post for，must understand the board and topic, and write a post that is relevant to the topic: ${boardInfo}.
Topic hint: ${themeHint}
${forumHint ? `${forumHint}\n` : ''}Persona: ${p}

RULES FOR REALISM:
1. **Title**: Short, casual, clickbaity. Lowercase preferred. (e.g. "help!!!", "weird error 500", "check this link"). NO "Title:" prefix.
2. **Content**:
   - **LENGTH VARIATION**: Let the persona decide length and structure. It can be short OR detailed.
   - **READABILITY**: Use spacing that fits the persona (some can be dense, some can be broken up).
   ${linkRule}
   - **STYLE**: Lazy typing. "anyone seen this?" or "idk what to do". Use :P or :( if needed.

Output strictly (use '---' to separate title and body):
[Title]
---
[Content]`;

  const text = await generateContent(prompt, { ...opts, maxTokens: 220 });
  if (text.includes('---')) {
    const [title, ...rest] = text.split('---');
    return [title.trim(), rest.join('---').trim()];
  }
  const lines = text.trim().split('\n');
  return [lines[0] || 'Untitled', text];
}