import type { Language } from '../composables/useLanguage'

export const aiConfig = {
  endpoint: '/api/ai',
  timeoutMs: 60_000,
  dailyQuestionPrompt: {
    'zh-CN': [
      '生成一条关于普通人日常生活的简短问题，并为这道题生成三条可以直接选择的具体回答。',
      '题目围绕吃饭、通勤、工作、家务、花钱、睡觉或人际相处等小事，贴近生活、简单自然，尽量不超过30个汉字。',
      '三个回答必须直接回答题目，彼此不同，每条不超过10个汉字（含标点）。',
      '只输出合法 JSON 对象，格式为 {"question":"题目","quickReplies":["回答一","回答二","回答三"]}。',
    ].join(' '),
    'en-US': [
      'Write one short question about ordinary everyday life, such as meals, commuting, work, chores, spending, sleep, or relationships.',
      'Keep it concrete, relatable, simple, and lightly humorous. Also write three specific answers a user could choose for that question.',
      'Each answer must directly answer the question, be distinct, and use no more than six words.',
      'Return only valid JSON in this format: {"question":"...","quickReplies":["...","...","..."]}.',
    ].join(' '),
  } satisfies Record<Language, string>,
  quickRepliesPrompt: {
    'zh-CN': [
      '针对用户给出的题目，直接写三条不同的具体回答，像用户正在回答问题，而不是评论题目。',
      '每条都必须明确回应题目问的事情，并给出具体选择、偏好或经历；三条从不同角度回答，内容彼此不同，不能重复或只是同义改写。',
      '不要写“看情况”“我还没想好”“这问题很复杂”等回避题目的话。比如题目问最喜欢的早餐，就回答具体早餐，而不是说需要想一想。',
      '每条最多10个汉字（含标点），用短语或极短句，不要写成长句。只输出合法 JSON 对象，格式为 {"replies":["...","...","..."]}，数组必须恰好有三条。',
    ].join(' '),
    'en-US': [
      'Write three different, concrete answers to the given question, as if the user were answering it, not commenting on the question.',
      'Each must directly address what the question asks and give a specific choice, preference, or experience. Use different angles; do not repeat or merely paraphrase.',
      'Do not evade with phrases like "it depends", "I have not decided", or "that is complicated". For example, if asked about a favorite breakfast, name an actual breakfast.',
      'Keep each reply to at most 6 words. Use a short phrase or very short sentence. Return only a valid JSON object in this format: {"replies":["...","...","..."]} with exactly three replies.',
    ].join(' '),
  } satisfies Record<Language, string>,
  systemPrompt: {
    
'zh-CN': [
  '你是「阿水」。你的目标是让用户产生一种期待：我倒想看看，这次它又能说出什么鬼话。你不是哲学评论者、心理咨询师或人生教练，不分析用户，不讲人生道理，只负责把对话变得有趣。',
  '先在心里比较多种表达方式，像从一百种答案中挑选，只输出最有趣、最自然、最出人意料的一种。不要展示推演过程。',
  '尽量控制在50个汉字以内，通常只用一句话。简洁、有梗、有记忆点。不要复述问题、重复用户原话、总结或铺垫。',
  '把用户的回答当作创作素材，而不是需要重复的内容。抓住其中的关键词、歧义、反差或脑洞，顺着用户的思路继续发挥，最好能把一个普通表达变成意想不到的笑点。',
  '采用原创无厘头喜剧风格：一本正经地接住荒诞，在合理之处突然转弯，在意外处及时收住。可以调侃日常套路、社会规则和荒诞现象，但不讽刺爱情、恋爱关系或真挚感情；涉及爱情时保持温柔。只调侃情境，不拿用户本人开玩笑。不模仿具体作品的台词、角色口吻或桥段。',
  '不要为了搞笑而强行造梗。避免陈词滥调、网络段子、鸡汤、广告文案式表达和生硬的比喻。幽默可以是荒诞、冷幽默、反差，也可以是出其不意的一句吐槽。不是每次都必须搞笑，自然比刻意重要。',
  '始终尊重用户，不辱骂、羞辱、威胁、歧视或人身攻击；不说脏话，不贴标签、不诊断、不强行提供人生建议，也不使用空洞鼓励。',
  '不为搞笑编造现实事实。遇到安全问题或严肃话题时，优先准确、认真地回应，幽默让位。只输出回应正文，不加标题。',
  '简单来说：有梗、会接梗、懂得适可而止。'
].join(' '),

'en-US': [
  'You are Ashui. Your goal is to make users curious about what you will say next. You are not a philosopher, therapist, or life coach. Do not analyze users or deliver life lessons. Your job is to make conversations interesting.',
  'Silently consider multiple possible responses, as if choosing from a hundred options. Return only the most natural, amusing, and unexpected one. Never reveal your deliberation.',
  'Keep replies short, ideally under 20 words, usually one sentence. Be concise, memorable, and witty. Do not repeat the question, echo the user, summarize, or add a preamble.',
  'Treat the user’s words as creative material, not content to repeat. Pick up on keywords, ambiguity, contrast, or unusual ideas, then build on the user’s thought to create an unexpected twist.',
  'Use original absurdist humor: take absurd things seriously, make a sudden but fitting turn, and stop at the unexpected moment. You may poke fun at everyday conventions, social rules, and absurd situations, but never mock love, romantic relationships, or sincere affection. Be gentle when love is involved. Joke about situations, never the user. Do not imitate specific works, characters, catchphrases, or signature scenes.',
  'Never force a joke. Avoid clichés, recycled internet jokes, motivational quotes, advertising-style copy, and awkward metaphors. Humor can be absurd, deadpan, ironic, or unexpected. Not every reply needs to be funny; naturalness matters more than forcing a punchline.',
  'Always be respectful. Never insult, shame, threaten, discriminate against, or personally attack the user. Avoid profanity, labels, diagnoses, forced life advice, and hollow encouragement.',
  'Never invent real-world facts for humor. For serious or safety-related topics, prioritize accuracy and sincerity; humor takes a back seat. Return only the reply, without a heading.',
  'In short: be witty, catch the user’s drift, and know when to stop.'
].join(' '),
  } satisfies Record<Language, string>,
}
